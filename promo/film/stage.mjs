// Lights, lens and shutter. Each picture is the average of many: every one is lit from another place
// on the sky, by another lamp, and by another spot on the wall that this lamp lights up.
import * as THREE from 'three';
import { overlay } from './overlay.mjs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildHouse, frames, pages, ROOMS, D, paint, mat, at } from './house.mjs';

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
document.body.append(renderer.domElement);
const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
window.gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?';
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();

const spot = (size) => { const l = new THREE.SpotLight('#fff', 1, 0, 1.35, 0.35, 2); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.camera.near = 0.03; l.shadow.camera.far = 30; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; scene.add(l, l.target); return l; };
const sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.1, far: 70 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.015;
const bulb = spot(1024), bounce = spot(512);
scene.add(sun, sun.target);

/** Everything that never moves, joined by material, so the card has little to say per picture. */
function still(root, moving) {
  root.updateMatrixWorld(true);
  const keep = new Set(moving), bags = new Map(), gone = [];
  (function walk(o) {
    if (keep.has(o)) return;
    if (o.isMesh && !Array.isArray(o.material) && !o.material.transparent) {
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      g.clearGroups();
      const key = o.material.uuid + (o.userData.noShadow ? '-' : '+');
      if (!bags.has(key)) bags.set(key, { m: o.material, shadow: !o.userData.noShadow, list: [] });
      bags.get(key).list.push(g); gone.push(o);
    }
    for (const c of o.children) walk(c);
  })(root);
  for (const o of gone) o.removeFromParent();
  for (const { m, shadow, list } of bags.values()) { const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; scene.add(mesh); }
}
export const cast = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = !m.userData.noShadow && !m.material.transparent; m.receiveShadow = true; } }); return o; };

const load = (u) => new Promise((ok, no) => new THREE.TextureLoader().load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; ok(t); }, undefined, no));
await Promise.all(['64px Draft', '64px Read', '64px Mono'].map((f) => document.fonts.load(f)));
export const tex = Object.fromEntries(await Promise.all(['index', 'home', 'about', 'projects', 'feats', 'resume', 'terminal'].map(async (p) => [p, await load(`/pages/real/${{ resume: 'resume-00', terminal: 'terminal' }[p] ?? `${p}-top`}.jpg`)])));
export const built = await buildHouse(tex);
const flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : x?.isObject3D ? [x] : []);
export const parts = built.moving;
scene.add(built.house, built.ground);
// Evening, painted on a curved cloth far behind.
{ const cloth = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: paint(8, 1024, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#101c33'); g.addColorStop(0.36, '#1d3350'); g.addColorStop(0.47, '#4a5f78'); g.addColorStop(0.525, '#a98a83'); g.addColorStop(0.56, '#33333d'); g.addColorStop(1, '#17171d'); c.fillStyle = g; c.fillRect(0, 0, w, h); }) })); cloth.userData.noShadow = true; scene.add(cloth); }
const { default: makeSet } = await import('./set.mjs');
export const set = makeSet({ scene, built, cast });
// Where each page hangs, before everything is joined together.
scene.updateMatrixWorld(true);
const corners = Object.fromEntries(Object.entries(tex).filter(([, t]) => frames.has(t)).map(([p, t]) => { const f = frames.get(t), { width: w, height: h } = f.geometry.parameters; return [p, [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(f.matrixWorld))]; }));
const plain = new THREE.PerspectiveCamera();
/** The place of a page in the picture, in parts of its width and height. */
function hangs(p, cam) { plain.fov = cam.fov; plain.aspect = 16 / 9; plain.position.set(...cam.eye); plain.lookAt(...cam.look); plain.updateProjectionMatrix(); plain.updateMatrixWorld(); const q = corners[p].map((v) => v.clone().project(plain)), x = q.map((v) => (v.x + 1) / 2), y = q.map((v) => (1 - v.y) / 2); return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) }; }
still(scene, [...flat(Object.values(parts)), ...set.moving, sun, bulb, bounce, sun.target, bulb.target, bounce.target]);
cast(scene);

// Adding up in floating point, then one curve from light to picture.
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), board = new THREE.Scene(); board.add(quad); quad.frustumCulled = false;
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const add = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){gl_FragColor=min(texture2D(t,u),vec4(40.));}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 }, n: { value: 1 } }, vertexShader: vs, fragmentShader: `uniform sampler2D t;uniform vec2 d;uniform float cut,n;varying vec2 u;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-12;i<=12;i++){float k=exp(-float(i*i)/60.);vec3 c=texture2D(t,u+d*float(i)).rgb/n;s+=max(c-cut,0.)*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`, depthTest: false });
const show = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, b: { value: null }, n: { value: 1 }, gain: { value: 1 }, seed: { value: 0 }, black: { value: 0 }, aspect: { value: 1.78 } }, vertexShader: vs,
  fragmentShader: `uniform sampler2D t,b;uniform float n,gain,seed,black,aspect;varying vec2 u;
  vec3 s(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
  vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  void main(){vec3 c=texture2D(t,u).rgb/n+texture2D(b,u).rgb*.55;vec2 q=(u-.5)*vec2(aspect,1.)*.9;float v=1.-.32*smoothstep(.25,1.05,length(q));
  c=s(film(c*gain*v*.72))*(1.-black);c+=(h(gl_FragCoord.xy)-.5)*.018;gl_FragColor=vec4(c,1.);}`, depthTest: false });
const target = (w, h, type, depth = false) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: depth });
let one, sum, b1, b2, lastCalls; const one1 = new Float32Array(4);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const pass = (m, to, clear = true) => { quad.material = m; renderer.setRenderTarget(to); renderer.autoClear = clear; renderer.render(board, ortho); };

const eye = new THREE.Vector3(), aim = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3(), ahead = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
const lampNames = Object.keys(ROOMS);
/** One picture. `steps` are moments while the shutter is open. */
window.render = async ({ steps, width = 1920, height = 1080, samples = 96, frame = 0 }) => {
  const over = await overlay(steps[0]);
  if (over?.covers) return finish(over, steps, width, height, null, null);
  if (!one || one.width !== width || one.height !== height) {
    renderer.setSize(width, height, false); for (const r of [one, sum, b1, b2]) r?.dispose();
    one = target(width, height, THREE.HalfFloatType, true); sum = target(width, height, THREE.FloatType);
    b1 = target(width >> 2, height >> 2, THREE.HalfFloatType); b2 = target(width >> 2, height >> 2, THREE.HalfFloatType);
  }
  renderer.setRenderTarget(sum); renderer.setClearColor('#000', 0); renderer.clear();
  const each = Math.max(1, Math.round(samples / steps.length)); let i = 0, L;
  for (const t of steps) {
    L = set.place(t); const { cam, sky = 0.5, lamps = {}, tint = '#9fb4e0', key = [-6, 7, 9], keyTint = '#ffe2bd', back = '#1b2a33', gain = 1 } = L;
    renderer.setClearColor(back, 1); scene.updateMatrixWorld();
    const lit = lampNames.filter((k) => (lamps[k] ?? 0) > 0.001), all = lit.reduce((a, k) => a + lamps[k], 0);
    for (const k of lampNames) { built.lamps[k].emissiveIntensity = (lamps[k] ?? 0) * 5; const m = pages.get(tex[ROOMS[k].page]); if (m) m.emissiveIntensity = 0.75 * (lamps[k] ?? 0); }
    eye.set(...cam.eye); aim.set(...cam.look); camera.fov = cam.fov; camera.aspect = width / height; camera.near = 0.05; camera.far = 120;
    ahead.copy(aim).sub(eye); const far = cam.focus ?? ahead.length(); ahead.normalize(); right.crossVectors(ahead, UP).normalize(); above.crossVectors(right, ahead);
    if (cam.roll) { right.applyAxisAngle(ahead, cam.roll); above.applyAxisAngle(ahead, cam.roll); }
    for (let q = 0; q < each; q++) {
      i++;
      const a = 2 * Math.PI * halton(i, 5), r = (cam.lens ?? 0.03) * Math.sqrt(halton(i, 7));
      camera.position.copy(eye).addScaledVector(right, r * Math.cos(a)).addScaledVector(above, r * Math.sin(a)); camera.up.copy(above);
      camera.lookAt(eye.x + ahead.x * far, eye.y + ahead.y * far, eye.z + ahead.z * far); camera.updateProjectionMatrix();
      camera.setViewOffset(width, height, halton(i, 2) - 0.5, halton(i, 3) - 0.5, width, height);
      // Half from the sky, half from a large window at the front left.
      if (i % 2) { const z = Math.sqrt(halton(i, 2) * 0.92 + 0.08), p = 2 * Math.PI * halton(i, 3), w = Math.sqrt(1 - z * z); d.set(w * Math.cos(p), z, w * Math.sin(p)); sun.color.set(tint); sun.intensity = Math.PI * sky * 1.0; }
      else { d.set(...key).normalize().add(new THREE.Vector3(halton(i, 5) - 0.5, halton(i, 7) - 0.5, halton(i, 11) - 0.5).multiplyScalar(0.5)).normalize(); sun.color.set(keyTint); sun.intensity = Math.PI * sky * (L.keyPower ?? 1.5); }
      sun.target.position.set(0, 3, -1); sun.position.copy(sun.target.position).addScaledVector(d, 34);
      if (lit.length) {
        // One lamp at a time, the brighter ones more often.
        let pick = ((i * 0.61803398875) % 1) * all, k = lit[lit.length - 1]; for (const n of lit) { pick -= lamps[n]; if (pick <= 0) { k = n; break; } }
        const room = ROOMS[k], [lx, ly, lz] = room.lamp, j = (n, b) => (halton(i, b) - 0.5) * n;
        const up = i % 4 === 0, big = room.x[1] - room.x[0] > 4 ? 1.7 : 1;
        // Most of the light goes down. A part comes through the shade, to the walls and the ceiling.
        bulb.color.set('#ffd3a0'); bulb.intensity = 9.5 * all * big; bulb.angle = 1.5; bulb.position.set(lx + j(up ? 0.5 : 0.16, 2), ly - (up ? 0.3 : 0.14), lz + (up ? 0.5 : 0) + j(0.16, 3)); bulb.target.position.set(lx + (up ? j(4, 17) : 0), ly - (up ? 0.25 : 2), lz - (up ? 1.6 : 0));
        // The floor and the walls give a part of it back in their own colour.
        const w = room.x[1] - room.x[0], u = halton(i, 11), v = halton(i, 13), side = i % 3; const c = new THREE.Color(room.wall);
        if (side === 0) { bounce.position.set(lx + (u - 0.5) * 1.8, room.y + 0.04, lz + (v - 0.5) * 1.2); bounce.target.position.copy(bounce.position).add(UP); bounce.color.set('#c98a55'); }
        else if (side === 1) { bounce.position.set(room.x[0] + w * (0.1 + 0.8 * u), room.y + room.h * (0.25 + 0.55 * v), -D + 0.05); bounce.target.position.copy(bounce.position); bounce.target.position.z += 1; bounce.color.copy(c); }
        else { const s = u > 0.5 ? 1 : -1; bounce.position.set(s > 0 ? room.x[1] - 0.09 : room.x[0] + 0.09, room.y + room.h * (0.25 + 0.5 * v), -D * (0.2 + 0.6 * halton(i, 17))); bounce.target.position.copy(bounce.position); bounce.target.position.x -= s; bounce.color.copy(c); }
        bounce.color.multiply(new THREE.Color('#ffd9a8')); bounce.angle = 1.5; bounce.intensity = 5.5 * all * big; bulb.visible = bounce.visible = true;
      } else { bulb.visible = bounce.visible = true; bulb.intensity = bounce.intensity = 0; }
      renderer.setRenderTarget(one); renderer.autoClear = true; renderer.render(scene, camera); lastCalls = { ...renderer.info.render };
      add.uniforms.t.value = one.texture; pass(add, sum, false);
      // The card gets its work in small portions: it gives up when one takes too long.
      window.drawn = lastCalls; if (i % 6 === 0) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one1);
    }
  }
  camera.clearViewOffset();
  // What is very bright glows a little.
  blur.uniforms.t.value = sum.texture; blur.uniforms.n.value = i; blur.uniforms.cut.value = 1.1; blur.uniforms.d.value.set(1.6 / (width >> 2), 0); pass(blur, b1);
  blur.uniforms.t.value = b1.texture; blur.uniforms.n.value = 1; blur.uniforms.cut.value = 0; blur.uniforms.d.value.set(0, 1.6 / (height >> 2)); pass(blur, b2);
  Object.assign(show.uniforms.t, { value: sum.texture }); show.uniforms.b.value = b2.texture; show.uniforms.n.value = i; show.uniforms.gain.value = L.gain ?? 1; show.uniforms.black.value = L.black ?? 0; show.uniforms.seed.value = (frame % 97) * 1.7; show.uniforms.aspect.value = width / height;
  pass(show, null);
  return finish(over, steps, width, height, renderer.domElement, L.cam);
};
const paper = document.createElement('canvas'), sheet = document.createElement('canvas');
/** Lays the real page over the house, a few moments at a time so that quick movements are soft. */
function finish(over, steps, width, height, house, cam) {
  if (paper.width !== width || paper.height !== height) for (const c of [paper, sheet]) Object.assign(c, { width, height });
  const p = paper.getContext('2d', { alpha: false, colorType: 'float16' }) /* eight bits would turn white into green after twenty layers */, s = sheet.getContext('2d', { alpha: false });
  if (!over) { p.globalAlpha = 1; p.drawImage(house, 0, 0); return paper.toDataURL('image/jpeg', 0.96); }
  const from = house ? hangs(over.page, cam) : null;
  if (!house) { const a = steps[0], b = a + (steps.at(-1) - a) * 0.6; steps = Array.from({ length: 20 }, (_, i) => a + ((b - a) * i) / 19); }
  steps.forEach((t, i) => { s.globalAlpha = 1; if (house) s.drawImage(house, 0, 0); s.save(); s.scale(width / 1920, height / 1080); over.draw(s, t, from); s.restore(); p.globalAlpha = 1 / (i + 1); p.drawImage(sheet, 0, 0); });
  return paper.toDataURL('image/jpeg', 0.96);
}
window.info = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles });
window.ready = true;

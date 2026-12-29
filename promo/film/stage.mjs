// Light, lens, shutter and the wet floor. Every picture is the average of many, each with the light, the lens, the moment and the roughness of the floor slightly moved.
import * as THREE from 'three';
import { build, Y } from './lab.mjs';
import { makeSet } from './set.mjs';
import { overlay } from './overlay.mjs';
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; document.body.append(renderer.domElement);
const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'); window.gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?';
await Promise.all(['64px Draft', '64px Read', '700 64px Read', '64px Mono', '700 64px Mono'].map((f) => document.fonts.load(f)));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), B = await build(), place = makeSet(B); B.root.matrixAutoUpdate = false; scene.add(B.root);
const soft = new THREE.DirectionalLight('#dbe6ff', 1), rim = new THREE.DirectionalLight('#9fc0ff', 1), screen = new THREE.PointLight('#ffffff', 1, 0, 2); scene.add(soft, soft.target, rim, rim.target, screen);
// A studio without walls: a faint haze behind the page, and nothing else.
const haze = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec3 p;void main(){float d=distance(p,normalize(vec3(0.,.10,-1.)));gl_FragColor=vec4((vec3(.020,.029,.046)*exp(-d*d*2.6)+vec3(.0032,.0040,.0058))*k,1.);}' })); haze.renderOrder = -10; scene.add(haze);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShaderMaterial({ transparent: true, depthWrite: true, vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 v=normalize(cameraPosition-p);float f=pow(1.-max(v.y,0.),4.);float far=1.-smoothstep(5.,26.,length(p.xz));gl_FragColor=vec4(vec3(.0036,.0044,.0062),mix(.80,.4,f)*far);}' })); floor.rotation.x = -Math.PI / 2; scene.add(floor);

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), board = new THREE.Scene(); board.add(quad); quad.frustumCulled = false;
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const add = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){gl_FragColor=min(texture2D(t,u),vec4(30.));}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 }, n: { value: 1 } }, vertexShader: vs, fragmentShader: `uniform sampler2D t;uniform vec2 d;uniform float cut,n;varying vec2 u;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-16;i<=16;i++){float k=exp(-float(i*i)/90.);vec3 c=texture2D(t,u+d*float(i)).rgb/n;s+=max(c-cut,0.)*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`, depthTest: false });
const show = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, b: { value: null }, n: { value: 1 }, seed: { value: 0 }, black: { value: 0 }, aspect: { value: 1.78 } }, vertexShader: vs, fragmentShader: `uniform sampler2D t,b;uniform float n,seed,black,aspect;varying vec2 u;
  vec3 s(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  void main(){vec3 c=texture2D(t,u).rgb/n;c+=texture2D(b,u).rgb*.5;vec2 q=(u-.5)*vec2(aspect,1.);float v=1.-.22*smoothstep(.35,1.05,length(q));c=s(film(c*v*.95))*(1.-black);c+=(h(gl_FragCoord.xy)-.5)*.011;gl_FragColor=vec4(c,1.);}`, depthTest: false });
const target = (w, h, type, depth = false) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: depth }); let one, sum, b1, b2; const one1 = new Float32Array(4);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, bump = (i, a, b) => Math.sqrt(-2 * Math.log(1 - 0.985 * halton(i, a))) * Math.cos(2 * Math.PI * halton(i, b));
const pass = (m, to, clear = true) => { quad.material = m; renderer.setRenderTarget(to); renderer.autoClear = clear; renderer.render(board, ortho); };
const eye = new THREE.Vector3(), aim = new THREE.Vector3(), right = new THREE.Vector3(), above = new THREE.Vector3(), ahead = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), flip = new THREE.Matrix4();
window.render = async ({ steps, width = 1920, height = 1080, samples = 96, frame = 0 }) => {
  if (!one || one.width !== width) { renderer.setSize(width, height, false); for (const r of [one, sum, b1, b2]) r?.dispose(); one = target(width, height, THREE.HalfFloatType, true); sum = target(width, height, THREE.FloatType); b1 = target(width >> 2, height >> 2, THREE.HalfFloatType); b2 = target(width >> 2, height >> 2, THREE.HalfFloatType); }
  renderer.setRenderTarget(sum); renderer.setClearColor('#000', 0); renderer.clear(); renderer.setClearColor('#000', 1);
  const each = Math.max(1, Math.round(samples / steps.length)); let i = 0, L;
  for (const t of steps) {
    L = place(t); const { cam } = L; eye.set(...cam.eye); aim.set(...cam.look); camera.aspect = width / height; camera.fov = (2 * Math.atan(Math.tan(cam.fovx / 2) / camera.aspect) * 180) / Math.PI; camera.near = Math.max(0.02, cam.focus * 0.06); camera.far = 160;
    ahead.copy(aim).sub(eye).normalize(); right.crossVectors(ahead, UP).normalize(); above.crossVectors(right, ahead); const wet = eye.y - Math.tan((camera.fov * Math.PI) / 360) * cam.focus < 1.2 || cam.w > 3000;
    for (let q = 0; q < each; q++) {
      i++; const a = 2 * Math.PI * halton(i, 5), r = cam.lens * Math.sqrt(halton(i, 7)); camera.position.copy(eye).addScaledVector(right, r * Math.cos(a)).addScaledVector(above, r * Math.sin(a)); camera.up.copy(above); camera.lookAt(eye.x + ahead.x * cam.focus, eye.y + ahead.y * cam.focus, eye.z + ahead.z * cam.focus); camera.updateProjectionMatrix(); camera.setViewOffset(width, height, halton(i, 2) - 0.5, halton(i, 3) - 0.5, width, height);
      soft.position.set((halton(i, 2) - 0.5) * 9, 9, 3 + halton(i, 3) * 5); soft.intensity = 1.5; rim.position.set(i % 2 ? 8 : -8, 3 + halton(i, 5) * 4, -5 + halton(i, 7) * 2); rim.intensity = 2.6;
      screen.position.set((halton(i, 11) - 0.5) * 1.5, Y(halton(i, 13) * 5654), 0.35); screen.intensity = 5 * L.glow;
      renderer.setRenderTarget(one); renderer.autoClear = true;
      if (wet) { flip.set(1, bump(i, 3, 11) * 0.02, 0, 0, 0, -1, 0, 0, 0, bump(i, 5, 13) * 0.045, 1, 0, 0, 0, 0, 1); floor.visible = false; B.root.matrix.copy(flip); B.root.matrixWorldNeedsUpdate = true; renderer.render(scene, camera); renderer.autoClear = false; renderer.clearDepth(); haze.visible = false; floor.visible = true; } else floor.visible = false;
      B.root.matrix.identity(); B.root.matrixWorldNeedsUpdate = true; renderer.render(scene, camera); haze.visible = true;
      add.uniforms.t.value = one.texture; pass(add, sum, false); if (i % 6 === 0) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one1);
    }
  }
  camera.clearViewOffset();
  blur.uniforms.t.value = sum.texture; blur.uniforms.n.value = i; blur.uniforms.cut.value = 1.45; blur.uniforms.d.value.set(2 / (width >> 2), 0); pass(blur, b1); blur.uniforms.t.value = b1.texture; blur.uniforms.n.value = 1; blur.uniforms.cut.value = 0; blur.uniforms.d.value.set(0, 2 / (height >> 2)); pass(blur, b2);
  show.uniforms.t.value = sum.texture; show.uniforms.b.value = b2.texture; show.uniforms.n.value = i; show.uniforms.black.value = L.black; show.uniforms.seed.value = (frame % 97) * 1.7; show.uniforms.aspect.value = width / height; pass(show, null);
  return finish(steps, width, height, L);
};
const paper = document.createElement('canvas'), plain = new THREE.PerspectiveCamera(), q = new THREE.Vector3();
function finish(steps, width, height, L) {
  if (paper.width !== width || paper.height !== height) Object.assign(paper, { width, height }); const c = paper.getContext('2d', { alpha: false }); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(renderer.domElement, 0, 0); c.scale(width / 1920, height / 1080);
  const { cam } = L; plain.aspect = 16 / 9; plain.fov = camera.fov; plain.position.set(...cam.eye); plain.lookAt(...cam.look); plain.updateProjectionMatrix(); plain.updateMatrixWorld();
  overlay(c, steps[0], (x, y, z) => { q.set(x, y, z).project(plain); return [(q.x + 1) * 960, (1 - q.y) * 540]; }, B); return paper.toDataURL('image/jpeg', 0.96);
}
window.ready = true;

// The things in the studio: a page on steel cables, taken apart into sheets, and the four instruments that look at it.
// One pixel of the page is K metres. The page is 1.6 m wide and 7 m tall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const TALL = 5654, K = 1.6 / 1280, TOP = 7.62, X = (x) => (x - 640) * K, Y = (y) => TOP - y * K;
export const TINT = { aesthetic: '#4f9dff', flow: '#ffad33', access: '#ff5545', persona: '#3ddc84' };
const V = THREE.Vector3, lin = (c) => new THREE.Color(c);
const json = async (u) => (await fetch(u)).json();
const load = (u) => new Promise((ok, no) => new THREE.TextureLoader().load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; ok(t); }, undefined, no));
export const facts = await json('/layers/facts.json'), rings = await json('/layers/rings.json'), hand = await json('/site/facts.json'), sizes = await json('/site/pages/sizes.json');
export const STOPS = hand.stops, short = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), COUNT = { links: facts.ways.filter((w) => w.to).length, places: new Set(facts.ways.filter((w) => w.to).map((w) => short(w.to))).size };

// ---- sheets
const vs = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fs = `uniform sampler2D map;uniform vec4 at,win;uniform float op,light,ink,inA,outA,soft,rake,fade;uniform vec3 tint;varying vec2 u;
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){vec2 p=at.xy+vec2(u.x,1.-u.y)*at.zw;float m=1.-smoothstep(-soft,soft,box(p-win.xy,win.zw,min(14.,min(win.z,win.w))));vec4 c=texture2D(map,u);
vec3 g=pow(c.rgb,vec3(1./2.2));float up=clamp((dot(g,vec3(1./3.))-.9806)*52.,0.,1.);vec3 seen=mix(vec3(.012,.035,.10),vec3(.30,.75,1.7),up)*step(.955,g.r)+vec3(.004,.01,.03);
c.rgb=mix(pow(c.rgb,vec3(1.45)),tint,ink);c.rgb=mix(c.rgb*light,seen*light,rake*m*step(.5,c.a));gl_FragColor=vec4(c.rgb,c.a*op*mix(outA,inA,m));}`;
const FULL = [0, 0, 1280, TALL];
export function sheet(map, at = FULL) {
  const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: map }, at: { value: new THREE.Vector4(...at) }, win: { value: new THREE.Vector4(640, -900, 10, 10) }, op: { value: 0 }, light: { value: 1 }, ink: { value: 0 }, inA: { value: 1 }, outA: { value: 1 }, soft: { value: 6 }, rake: { value: 0 }, fade: { value: 0 }, tint: { value: lin('#ffffff') } } });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(at[2] * K, at[3] * K), m); mesh.position.set(X(at[0] + at[2] / 2), Y(at[1] + at[3] / 2), 0); mesh.u = m.uniforms; return mesh;
}
const drawn = (scale, draw, h = TALL) => { const c = Object.assign(document.createElement('canvas'), { width: 1280 * scale, height: Math.round(h * scale) }), x = c.getContext('2d'); x.scale(scale, scale); draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
/** What a screen reader gets, written where it stands on the page. */
const names = () => drawn(2, (c) => { const inside = (a, b) => a !== b && a.x >= b.x - 2 && a.y >= b.y - 2 && a.x + a.w <= b.x + b.w + 2 && a.y + a.h <= b.y + b.h + 2; c.textBaseline = 'middle';
  const holders = facts.names.filter((n) => ['link', 'button', 'image', 'tab', 'switch', 'textbox'].includes(n.role) && n.w > 6 && n.h > 6);
  for (const n of holders) { const card = n.h > 200, r = card ? 10 : 5; c.strokeStyle = card ? 'rgba(255,120,104,.95)' : 'rgba(255,120,104,.42)'; c.lineWidth = card ? 2 : 1; c.beginPath(); c.roundRect(n.x + 1, n.y + 1, n.w - 2, n.h - 2, r); c.stroke(); if (n.h > 60) { c.font = '500 19px Mono'; c.fillStyle = '#ff8a7a'; c.fillText(n.role, n.x + 20, n.y + 30); } }
  for (const n of facts.names) { if (!n.name || !['StaticText', 'heading', 'image', 'button', 'link'].includes(n.role) || n.w < 6) continue; const text = n.role === 'StaticText'; if (text && facts.names.some((h) => h.role === 'heading' && (inside(n, h) || (h.name.includes(n.name.trim()) && Math.abs(h.y + h.h / 2 - n.y - n.h / 2) < h.h && Math.abs(h.x - n.x) < h.w)))) continue; if (!text && n.role !== 'heading' && n.role !== 'image' && facts.names.some((s) => s.role === 'StaticText' && inside(s, n))) continue;
    const lines = Math.max(1, Math.round(n.h / (n.h > 100 ? 58 : 30))), words = n.name.split(/\s+/), size = Math.min(46, (n.h / lines) * 0.62, n.role === 'image' ? 13 : 46); c.fillStyle = n.role === 'heading' ? '#fff0ec' : '#ffc4ba'; let s = Math.max(9, size), rows; for (; s > 7; s -= 0.5) { c.font = `500 ${s}px Mono`; rows = ['']; for (const w of words) { const l = `${rows.at(-1)} ${w}`.trim(); if (c.measureText(l).width > n.w + 4 && rows.at(-1)) rows.push(w); else rows[rows.length - 1] = l; } if (rows.length <= lines && Math.max(...rows.map((l) => c.measureText(l).width)) <= n.w + 6) break; } rows.forEach((l, i) => c.fillText(l, n.x + (n.role === 'image' ? 3 : 0), n.y + (n.h / rows.length) * (i + 0.5))); }
});
/** Every link and button, as an empty box: the ways out of the page. */
const ways = () => drawn(2, (c) => { for (const w of facts.ways) { c.fillStyle = 'rgba(255,173,51,.13)'; c.strokeStyle = '#ffad33'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2, Math.min(12, w.h / 2)); c.fill(); c.stroke(); } });

// ---- a line of light around something. `r` is its place on the page.
export function outline(colour) {
  const m = new THREE.ShaderMaterial({ vertexShader: vs, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { size: { value: new THREE.Vector2(1, 1) }, op: { value: 0 }, wide: { value: 2 }, glow: { value: 1.5 }, tint: { value: lin(colour) }, round: { value: 10 } },
    fragmentShader: `uniform vec2 size;uniform float op,wide,glow,round;uniform vec3 tint;varying vec2 u;float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
    void main(){vec2 p=(u-.5)*(size+60.);float d=abs(box(p,size*.5,min(round,min(size.x,size.y)*.5)));float a=1.-smoothstep(wide*.5-.4,wide*.5+.4,d);float h=exp(-d*d/90.)*.22;gl_FragColor=vec4(tint*glow,(a+h*(1.-a))*op);}` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); mesh.u = m.uniforms;
  mesh.put = (r, op, { pad = 5, wide = 2, z = 0.006, glow = 1.5, round = 10 } = {}) => { mesh.visible = op > 0.002; if (!mesh.visible) return; const w = r.w + pad * 2, h = r.h + pad * 2; m.uniforms.size.value.set(w, h); m.uniforms.op.value = op; m.uniforms.wide.value = wide; m.uniforms.glow.value = glow; m.uniforms.round.value = round; mesh.scale.set((w + 60) * K, (h + 60) * K, 1); mesh.position.set(X(r.x + r.w / 2), Y(r.y + r.h / 2), z); };
  return mesh;
}
// ---- threads. Each has a number, and is drawn as far as `grow` says.
function strands(curves, radius, colour) {
  const list = curves.map(({ curve, from = 0, to = 1, mark = 0, seg = 44 }) => { const g = new THREE.TubeGeometry(curve, seg, radius * (mark ? 2.1 : 1), 5), n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = from + (to - from) * g.attributes.uv.getX(i); a[i * 2 + 1] = mark; } g.setAttribute('along', new THREE.BufferAttribute(a, 2)); return g; });
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ink: { value: 0 }, grow: { value: 0 }, op: { value: 0 }, focus: { value: 0 }, tint: { value: lin(colour) }, pulse: { value: -1 } },
    vertexShader: 'attribute vec2 along;varying vec2 a;varying vec3 n;void main(){a=along;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float grow,op,focus,pulse,ink;uniform vec3 tint;varying vec2 a;varying vec3 n;void main(){if(a.x>grow)discard;float k=.35+.65*max(0.,n.z);float tip=smoothstep(grow-.035,grow,a.x)*step(grow,.999);float p=exp(-pow((a.x-pulse)*22.,2.));gl_FragColor=vec4(tint*(k*mix(.75,1.5,a.y)+(tip*2.+p*2.5*a.y)*(1.-ink)),op*mix(1.-focus*.88,1.,a.y));}' });
  const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.u = m.uniforms; mesh.frustumCulled = false; return mesh;
}
// ---- metal
const metal = (color, rough = 0.32, m = 0.9) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: m }), lamp = (color, power) => new THREE.MeshBasicMaterial({ color: lin(color).multiplyScalar(power) });
const box = (w, h, d, m, r = 0.008) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m), tube = (a, b, h, m, n = 40) => new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m);
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const label = (text, h, ink = '#dfe6ee') => { const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 128 }), x = c.getContext('2d'); x.font = '84px Draft'; const w = x.measureText(text).width; x.fillStyle = ink; x.textBaseline = 'middle'; x.fillText(text, 0, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.repeat.set(w / 1024, 1); return new THREE.Mesh(new THREE.PlaneGeometry((h * w) / 128, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); };

export async function build() {
  const root = new THREE.Group(), L = {}, body = metal('#23272e', 0.38), steel = metal('#aeb6c0', 0.24), dark = metal('#0c0e11', 0.5);
  const [whole, ground, pictures, words] = await Promise.all(['whole', 'ground', 'pictures', 'words'].map((n) => load(`/layers/${n}.png`)));
  const near = Object.fromEntries(await Promise.all([['hero', 0, 720], ['cards', 3440, 760], ['deploy', 4330, 300], ['foot', 4800, 420]].map(async ([n, y, h]) => [n, sheet(await load(`/layers/near-${n}.jpg`), [0, y, 1280, h])]))); near.badge = sheet(await load('/layers/near-badge.png'), [290, 52, 360, 90]);
  const agents = facts.names.find((n) => n.role === 'link' && n.h > 200 && n.x > 600 && n.y < 3600), spaced = sheet(await load('/layers/near-spaced.png'), [agents.x, agents.y, 605, 280]);
  const marks = await Promise.all(rings.map(async (r, i) => sheet(await load(`/layers/ring-${i}.png`), [r.clip.x, r.clip.y, r.clip.width, r.clip.height])));
  Object.assign(L, { whole: sheet(whole), ground: sheet(ground), pictures: sheet(pictures), words: sheet(words), ways: sheet(ways()), names: sheet(names()) });
  // White acrylic behind everything. Each sheet is a clear plate with a bright edge.
  const paper = sheet(drawn(0.05, (c) => { c.fillStyle = '#fafafa'; c.fillRect(0, 0, 1280, TALL); })), H = TALL * K, mid = Y(TALL / 2);
  const plates = {}; for (const n of ['ground', 'pictures', 'words', 'ways', 'names']) { const g = new THREE.Group(), glass = new THREE.MeshBasicMaterial({ color: '#8fb4e0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), rim = new THREE.MeshBasicMaterial({ color: '#cfe2ff', transparent: true, opacity: 0, depthWrite: false }); g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(1.6, H), glass), 0, mid, 0)); for (const s of [-1, 1]) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.004, H, 0.012), rim), s * 0.8, mid, 0), at(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.004, 0.012), rim), 0, mid + (s * H) / 2, 0)); g.set = (z, k, tint = '#cfe2ff') => { g.position.z = z; g.visible = k > 0.002; glass.opacity = 0.03 * k; rim.opacity = 0.85 * k; rim.color.set(tint); }; plates[n] = g; root.add(g); }
  const back = at(box(1.64, H + 0.04, 0.03, dark, 0.006), 0, mid, -0.03); root.add(back);
  [paper, L.whole, L.ground, L.pictures, L.words, L.ways, L.names].forEach((m, i) => { m.renderOrder = 10 + i; root.add(m); }); Object.values(near).forEach((m, i) => { m.renderOrder = 20 + i * 0.1; root.add(m); }); spaced.renderOrder = 22; root.add(spaced); marks.forEach((m) => { m.renderOrder = 23; root.add(m); });
  // Cables, rails and the beam that carries them.
  for (const s of [-1, 1]) { root.add(at(tube(0.006, 0.006, 3, steel, 10), s * 0.62, TOP + 1.5, -0.03), at(box(0.1, 0.07, 0.05, steel), s * 0.62, TOP + 0.02, -0.03), at(tube(0.02, 0.02, 9.2, steel, 24), s * 1.06, 4.6, -0.09), at(tube(0.075, 0.09, 0.05, body), s * 1.06, 0.025, -0.09)); }
  root.add(at(box(2.5, 0.09, 0.09, body), 0, 9.0, -0.09));

  // The four instruments. Their origin is the middle of what they look at.
  const heads = {}; for (const n of Object.keys(TINT)) { heads[n] = new THREE.Group(); heads[n].visible = false; root.add(heads[n]); }
  { const g = heads.aesthetic, t = TINT.aesthetic; g.add(at(box(2.26, 0.085, 0.075, body), 0, 0.13, 0.1), at(box(1.72, 0.012, 0.02, lamp(t, 3.2), 0.004), 0, 0.083, 0.1)); for (const s of [-1, 1]) g.add(at(box(0.13, 0.17, 0.2, body, 0.02), s * 1.06, 0.13, 0)); for (let i = 0; i <= 64; i++) g.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.0022, i % 8 ? 0.014 : 0.028, 0.001), new THREE.MeshBasicMaterial({ color: '#dfe6ee' })), -0.8 + i * 0.025, 0.115 + (i % 8 ? 0 : 0.007), 0.1385)); g.add(at(label('AESTHETIC', 0.036), -0.68, 0.152, 0.139)); }
  { const g = heads.flow, t = TINT.flow; g.add(at(box(0.16, 0.34, 0.16, body, 0.02), 1.06, 0, 0.02), at(tube(0.15, 0.15, 0.018, steel), 1.2, 0, 0.24, Math.PI / 2, 0, 0), at(tube(0.15, 0.15, 0.018, steel), 1.2, 0, 0.1, Math.PI / 2, 0, 0), at(tube(0.115, 0.115, 0.13, new THREE.MeshStandardMaterial({ color: '#c97a10', roughness: 0.6, emissive: lin(t), emissiveIntensity: 0.55 })), 1.2, 0, 0.17, Math.PI / 2, 0, 0), at(tube(0.03, 0.03, 0.2, dark), 1.2, 0, 0.17, Math.PI / 2, 0, 0), at(label('FLOW', 0.036), 1.0, 0.13, 0.102)); }
  { const g = heads.access, t = TINT.access; g.bars = [box(1, 0.06, 0.06, body), box(1, 0.06, 0.06, body), box(0.06, 1, 0.06, body), box(0.06, 1, 0.06, body), new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.012), lamp(t, 3)), new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.012), lamp(t, 3)), new THREE.Mesh(new THREE.BoxGeometry(0.008, 1, 0.012), lamp(t, 3)), new THREE.Mesh(new THREE.BoxGeometry(0.008, 1, 0.012), lamp(t, 3))]; const n = label('ACCESSIBILITY', 0.036); g.add(...g.bars, n);
    g.size = (w, h) => { const [a, b, c, d, e, f, i, j] = g.bars; a.scale.x = b.scale.x = w + 0.12; c.scale.y = d.scale.y = h; e.scale.x = f.scale.x = w; i.scale.y = j.scale.y = h; at(a, 0, h / 2 + 0.03, 0); at(b, 0, -h / 2 - 0.03, 0); at(c, -w / 2 - 0.03, 0, 0); at(d, w / 2 + 0.03, 0, 0); at(e, 0, h / 2 - 0.004, 0.02); at(f, 0, -h / 2 + 0.004, 0.02); at(i, -w / 2 + 0.004, 0, 0.02); at(j, w / 2 - 0.004, 0, 0.02); at(n, -w / 2 + 0.2, h / 2 + 0.031, 0.0315); }; g.size(1.7, 0.8); }
  { const g = heads.persona, t = TINT.persona; g.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.028, 24, 160), body), new THREE.Mesh(new THREE.TorusGeometry(0.371, 0.006, 12, 160), lamp(t, 3)), at(box(0.09, 0.09, 0.07, body, 0.015), 0.44, 0, 0), at(label('PERSONA', 0.03), -0.06, 0.4, 0.03)); }

  // Every link pulls a thread to the place it leads to, on a board to the right.
  const links = facts.ways.filter((w) => w.to), first =  links.find((w) => /deploy now/i.test(w.text)), second = links.findLast((w) => /^deploy now/i.test(w.text));
  const places = [...new Set(links.map((w) => short(w.to)))].filter((p) => p !== short(first.to) && p !== short(second.to)).sort(); places.splice(Math.round(places.length * 0.2), 0, short(first.to)); places.splice(Math.round(places.length * 0.72), 0, short(second.to));
  const BX = 2.05, BZ = 0.75, spotOf = (p) => 6.95 - (places.indexOf(p) / (places.length - 1)) * 6.2;
  const threads = strands(links.map((w, i) => { const a = new V(X(w.x + w.w), Y(w.y + w.h / 2), 0.02), b = new V(BX, spotOf(short(w.to)), BZ), mark = w === first || w === second ? 1 : 0, late = (i / links.length) * 0.35; return { curve: new THREE.CubicBezierCurve3(a, a.clone().add(new V(0.25, 0, 0.55 + (i % 7) * 0.04)), b.clone().add(new V(-0.75, 0, 0.15)), b), from: late, to: late + 0.62, mark }; }), 0.0017, TINT.flow); threads.renderOrder = 30; root.add(threads);
  const board = (() => { const h = 6.5, S2 = 1180 / 1, c = Object.assign(document.createElement('canvas'), { width: 1180, height: 7670 }), x = c.getContext('2d'); x.textBaseline = 'middle'; for (const p of places) { const y = ((7.1 - spotOf(p)) / h) * 7670, hot = p === short(first.to) || p === short(second.to); x.font = `${hot ? 700 : 450} 42px Mono`; x.fillStyle = hot ? '#ffcf87' : 'rgba(255,214,160,.62)'; x.beginPath(); x.arc(12, y, hot ? 11 : 7, 0, 7); x.fill(); x.fillText(p.length > 40 ? `${p.slice(0, 39)}…` : p, 40, y); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false })); return at(m, BX + 0.49, 7.1 - h / 2, BZ); })(); board.renderOrder = 31; root.add(board);
  // The way of the keyboard through the page, stop by stop.
  const mids = STOPS.map((s) => new V(X(s.x + s.w / 2), Y(s.y + s.h / 2), 0.03)), path = strands(mids.slice(1).map((b, i) => { const a = mids[i], d = a.distanceTo(b), m = a.clone().lerp(b, 0.5); m.z += 0.05 + d * 0.28; return { curve: new THREE.QuadraticBezierCurve3(a, m, b), from: i / (mids.length - 1), to: (i + 1) / (mids.length - 1), seg: 16 }; }), 0.0034, '#00a34a'); path.u.ink.value = 1; path.renderOrder = 30; root.add(path);
  // The other eight pages.
  const others = await Promise.all(Object.keys(sizes).map(async (n, i) => { const h = sizes[n], t = await load(`/site/pages/${n}.jpg`), m = new THREE.MeshBasicMaterial({ map: t, color: '#000' }), g = new THREE.Group(), side = i % 2 ? 1 : -1, slot = Math.floor(i / 2) + 1; g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(1.6, h * K), m), 0, TOP - (h * K) / 2, 0), at(box(1.64, h * K + 0.04, 0.03, dark, 0.006), 0, TOP - (h * K) / 2, -0.02)); for (const s of [-1, 1]) g.add(at(tube(0.005, 0.005, 2, steel, 8), s * 0.62, TOP + 1, -0.02)); at(g, side * slot * 2.35, 0, -0.35 * slot * slot * 0.35 + 0.02, 0, -side * slot * 0.1, 0); g.m = m; g.visible = false; g.name = n; g.slot = slot; root.add(g); return g; }));
  const outlines = Array.from({ length: 12 }, () => { const o = outline('#fff'); o.renderOrder = 40; root.add(o); return o; });
  return { root, L, paper, near, spaced, marks, plates, heads, threads, board, path, others, outlines, agents, first, second, spotOf: (w) => new V(BX, spotOf(short(w.to)), BZ), lin };
}

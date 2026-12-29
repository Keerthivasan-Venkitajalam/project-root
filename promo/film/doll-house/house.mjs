// The house: seven rooms for seven pages, with a front that swings open. Everything is built here, piece by piece.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const D = 2.7;
export const ROOMS = {
  hall: { x: [-4.8, 1.6], y: 0, h: 2.5, wall: '#ead9bd', page: 'index', lamp: [-1.6, 2.28, -1.2] },
  terminal: { x: [1.6, 4.8], y: 0, h: 2.5, wall: '#33463f', page: 'terminal', lamp: [3.2, 2.28, -1.2] },
  about: { x: [-4.8, -1.6], y: 2.62, h: 2.3, wall: '#cf8f80', page: 'about', lamp: [-3.2, 4.72, -1.2] },
  projects: { x: [-1.6, 1.6], y: 2.62, h: 2.3, wall: '#4d8d92', page: 'projects', lamp: [0.1, 4.8, -1.1] },
  feats: { x: [1.6, 4.8], y: 2.62, h: 2.3, wall: '#dba63f', page: 'feats', lamp: [3.2, 4.72, -1.2] },
  home: { x: [-2.7, 0], y: 5.04, h: 1.9, wall: '#8ea6cc', page: 'home', lamp: [-1.15, 6.72, -1.2] },
  resume: { x: [0, 2.7], y: 5.04, h: 1.9, wall: '#93ab80', page: 'resume', lamp: [1.15, 6.72, -1.2] },
};
const PEAK = 8.35, EAVE = 4.98, HALF = 5.25;
export const slopeAt = (x) => EAVE + (PEAK - EAVE) * (1 - Math.abs(x) / HALF);

const mixed = new Map();
/** Paint. The same plain paint is mixed once only, so that everything in it can be joined later. */
export const mat = (color, roughness = 0.78, more) => {
  if (more) return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...more });
  const k = color + roughness;
  if (!mixed.has(k)) mixed.set(k, new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 }));
  return mixed.get(k);
};
export const box = (w, h, d, m, r = 0.02) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);
export const tube = (r1, r2, h, m, n = 40) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m);
export const ball = (r, m) => new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), m);
export const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => (o.position.set(x, y, z), o.rotation.set(rx, ry, rz), o);

const random = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export function paint(w, h, draw, repeat) {
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

const planks = (base, n, seed) => paint(1024, 1024, (c, w, h) => {
  for (let i = 0; i < n; i++) {
    const y = (i * h) / n;
    c.fillStyle = shade(base, 0.82 + random(seed + i) * 0.36); c.fillRect(0, y, w, h / n);
    c.globalAlpha = 0.1; c.strokeStyle = '#2a1408';
    for (let k = 0; k < 9; k++) { c.beginPath(); const yy = y + random(seed + i * 9 + k) * (h / n); c.moveTo(0, yy); c.bezierCurveTo(w * 0.3, yy + 5, w * 0.6, yy - 6, w, yy + 2); c.lineWidth = 0.6 + random(k + i) * 1.6; c.stroke(); }
    c.globalAlpha = 0.6; c.fillStyle = '#1c0d05'; c.fillRect(0, y, w, 2.5);
    const cut = random(seed + i * 3.3) * w; c.fillRect(cut, y, 2.5, h / n); c.globalAlpha = 1;
  }
});
const PAPERS = {
  hall: (c, w, h, base) => { c.fillStyle = shade(base, 0.93); for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 26, h); },
  terminal: (c, w, h, base) => { c.fillStyle = shade(base, 0.8); for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 5); },
  about: (c, w, h, base) => { c.fillStyle = shade(base, 1.18); for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { c.beginPath(); c.arc(x + ((y / 64) % 2) * 32 + 16, y + 32, 7, 0, 7); c.fill(); } },
  projects: (c, w, h, base) => { c.strokeStyle = shade(base, 1.22); c.lineWidth = 3; for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.moveTo(0, x); c.lineTo(w, x); c.stroke(); } },
  feats: (c, w, h, base) => { c.fillStyle = shade(base, 1.16); for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x + 32, y + 12); c.lineTo(x + 46, y + 32); c.lineTo(x + 32, y + 52); c.lineTo(x + 18, y + 32); c.fill(); } },
  home: (c, w, h, base) => { c.fillStyle = shade(base, 1.2); for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(random(i) * w, random(i + 90) * h, 5 + random(i + 40) * 4, 0, 7); c.fill(); } },
  resume: (c, w, h, base) => { c.fillStyle = shade(base, 0.9); for (let x = 0; x < w; x += 42) c.fillRect(x, 0, 5, h); },
};

/** A flat wall, `w` by `h`, with openings, its lower left corner at the origin and its face towards +z. */
export function wall(w, h, material, holes = [], depth = 0.1, outline) {
  const s = new THREE.Shape();
  if (outline) { s.moveTo(...outline[0]); for (const p of outline.slice(1)) s.lineTo(...p); s.closePath(); } else { s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h); s.lineTo(0, h); s.closePath(); }
  for (const [x, y, hw, hh, round] of holes) {
    const p = new THREE.Path();
    p.moveTo(x, y); p.lineTo(x + hw, y);
    if (round) { p.lineTo(x + hw, y + hh - hw / 2); p.absarc(x + hw / 2, y + hh - hw / 2, hw / 2, 0, Math.PI, false); } else { p.lineTo(x + hw, y + hh); p.lineTo(x, y + hh); }
    p.closePath(); s.holes.push(p);
  }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 }), material);
  m.position.z = -depth;
  return m;
}

export const words = (text, { size = 64, font = 'Draft', ink = '#2b2118', back = '#f6ecd6', w = 512, h = 160, edge = '#2b2118' } = {}) =>
  paint(w, h, (c) => {
    c.fillStyle = back; c.fillRect(0, 0, w, h);
    if (edge) { c.strokeStyle = edge; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24); }
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${size}px ${font}`;
    const rows = text.split('\n');
    rows.forEach((r, i) => c.fillText(r, w / 2, h / 2 + 4 + (i - (rows.length - 1) / 2) * size * 1.15));
  });
export function plate(text, w, h, opt = {}, depth = 0.03) {
  const side = mat(opt.edge ?? '#8a6a3c');
  const face = mat('#ffffff', 0.6, { map: words(text, { w: Math.round(w * 640), h: Math.round(h * 640), ...opt }) });
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), [side, side, side, side, face, opt.behind ? mat('#ffffff', 0.6, { map: words(opt.behind, { w: Math.round(w * 640), h: Math.round(h * 640), ...opt }) }) : side]);
}

/** A panelled door. Its hinge is at the origin and it reaches to +x. `handle` is what most doors have. */
export function door(w, h, colour, handle = true) {
  const g = new THREE.Group(), m = mat(colour, 0.5), dark = mat(shade(colour, 0.72), 0.6);
  g.add(at(box(w, h, 0.06, m, 0.015), w / 2, h / 2, 0));
  for (const [y, ph] of [[h * 0.27, h * 0.36], [h * 0.72, h * 0.4]]) for (const z of [0.031, -0.031]) g.add(at(box(w * 0.66, ph, 0.012, dark, 0.004), w / 2, y, z), at(box(w * 0.58, ph * 0.88, 0.02, m, 0.01), w / 2, y, z));
  if (handle) for (const z of [0.07, -0.07]) g.add(at(ball(0.038, mat('#e8c46a', 0.25)), w - 0.09, h * 0.47, z));
  return g;
}
const frameAround = (w, h, colour) => {
  const g = new THREE.Group(), m = mat(colour, 0.6);
  g.add(at(box(0.09, h + 0.09, 0.07, m, 0.01), -0.045, h / 2 + 0.045, 0.02), at(box(0.09, h + 0.09, 0.07, m, 0.01), w + 0.045, h / 2 + 0.045, 0.02), at(box(w + 0.24, 0.11, 0.1, m, 0.015), w / 2, h + 0.055, 0.03));
  return g;
};
export const PROJECTS = ['AI Voice-Agent\nPlatform', 'GramPulse', 'Low-Latency\nOrder Book', 'Locus Forge', 'IoT Pipe-Inventory\nVision'];
export const HALLDOOR = { w: 0.74, h: 1.62, x: (i) => -4.35 + i * 1.18 };
export const CELL = { x: 3.62, w: 0.76, h: 1.66 };

function lampShade(colour) {
  const g = new THREE.Group();
  const glow = mat('#fff0cf', 1, { emissive: '#ffd9a0', emissiveIntensity: 0 });
  g.add(at(tube(0.012, 0.012, 0.22, mat('#2b2118')), 0, 0.1, 0));
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.21, 0.17, 40, 1, true), mat(colour, 0.5, { side: THREE.DoubleSide }));
  g.add(at(s, 0, -0.07, 0), at(ball(0.055, glow), 0, -0.1, 0));
  g.userData.glow = glow;
  g.traverse((o) => { o.userData.noShadow = true; });
  return g;
}
export const pages = new Map(), frames = new Map();
const picture = (tex, w, _, frame = '#3a2a1c') => {
  const h = (w * 9) / 16;
  const g = new THREE.Group();
  g.add(box(w + 0.1, h + 0.1, 0.05, mat(frame, 0.5), 0.012), at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', 0.55, { map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.75 })), 0, 0, 0.0265));
  pages.set(tex, g.children[1].material); frames.set(tex, g.children[1]); return g;
};
const books = (n, seed) => { const g = new THREE.Group(); let x = 0; for (let i = 0; i < n; i++) { const w = 0.035 + random(seed + i) * 0.035, h = 0.2 + random(seed + i + 0.4) * 0.1; const b = box(w, h, 0.15, mat(['#b5452f', '#2f5d62', '#e0b04a', '#efe4cc', '#5b4a7a', '#3f6b46'][Math.floor(random(seed + i * 2.2) * 6)], 0.7), 0.006); g.add(at(b, x + w / 2, h / 2, 0, 0, 0, i === n - 1 ? -0.14 : 0)); x += w + 0.004; } return g; };
const table = (w, h, d, colour) => { const g = new THREE.Group(), m = mat(colour, 0.6); g.add(at(box(w, 0.055, d, m, 0.015), 0, h, 0)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(tube(0.026, 0.018, h, m, 20), a * (w / 2 - 0.06), h / 2, b * (d / 2 - 0.06))); return g; };
const plant = (s = 1) => { const g = new THREE.Group(); g.add(at(tube(0.12, 0.085, 0.2, mat('#c4623f', 0.8)), 0, 0.1, 0)); for (let i = 0; i < 13; i++) { const a = i * 2.4, l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), mat(i % 3 ? '#4f7d4a' : '#6c9a55', 0.8)); l.scale.set(0.36, 1.5, 0.14); at(l, Math.cos(a) * 0.09, 0.32 + random(i) * 0.14, Math.sin(a) * 0.09, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); g.add(l); } g.scale.setScalar(s); return g; };
const rug = (w, d, a, b) => at(new THREE.Mesh(new RoundedBoxGeometry(w, 0.018, d, 2, 0.009), mat('#ffffff', 0.95, { map: paint(512, 256, (c) => { c.fillStyle = a; c.fillRect(0, 0, 512, 256); c.strokeStyle = b; for (const [i, l] of [[18, 10], [44, 4], [62, 14]]) { c.lineWidth = l; c.strokeRect(i, i, 512 - 2 * i, 256 - 2 * i); } c.fillStyle = b; for (let x = 120; x < 420; x += 54) { c.beginPath(); c.moveTo(x, 128); c.lineTo(x + 22, 100); c.lineTo(x + 44, 128); c.lineTo(x + 22, 156); c.fill(); } }) })), 0, 0.01, 0);
const cup = (s, colour = '#e8bb4d') => { const g = new THREE.Group(), m = mat(colour, 0.22); const pts = [[0.02, 0], [0.09, 0], [0.09, 0.03], [0.03, 0.05], [0.022, 0.14], [0.06, 0.18], [0.115, 0.26], [0.125, 0.36], [0.115, 0.36], [0.1, 0.27], [0.02, 0.2]].map((p) => new THREE.Vector2(...p)); g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m)); for (const k of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 12, 24), m); g.add(at(h, k * 0.13, 0.28, 0)); } g.scale.setScalar(s); return g; };

export async function buildHouse(tex) {
  const house = new THREE.Group(), moving = {}, lamps = {};
  const floorTex = Object.fromEntries(Object.entries({ hall: '#a9713f', terminal: '#4a4038', about: '#b98654', projects: '#8d6a4a', feats: '#a56a3c', home: '#c39a6b', resume: '#9a7048' }).map(([k, c], i) => [k, planks(c, 12, i * 50 + 3)]));
  const cream = mat('#efe6d4', 0.8), white = mat('#f7f2e6', 0.6);
  for (const [name, r] of Object.entries(ROOMS)) {
    const [x0, x1] = r.x, w = x1 - x0, g = new THREE.Group();
    const paperTex = paint(512, 512, (c, a, b) => { c.fillStyle = r.wall; c.fillRect(0, 0, a, b); PAPERS[name](c, a, b, r.wall); }, [0.55, 0.55]);
    const paper = mat('#ffffff', 0.92, { map: paperTex }), attic = r.y > 5;
    // Extruded walls take their pattern from their own measures, so one unit of wall is one unit of paper.
    const holes = name === 'hall' ? [0, 1, 2, 3, 4].map((i) => [HALLDOOR.x(i) - x0, 0, HALLDOOR.w, HALLDOOR.h]) : name === 'terminal' ? [[CELL.x - x0, 0, CELL.w, CELL.h]] : [];
    const top = (x) => (attic ? slopeAt(x) - r.y - 0.02 : r.h);
    const outline = attic ? [[0, 0], [w, 0], [w, top(x1)], [0, top(x0)]] : undefined;
    const back = wall(w, r.h, paper, holes, 0.1, outline); back.position.x = x0; back.position.y = r.y; back.position.z += -D; g.add(back);
    for (const [x, turn, h] of [[x0, Math.PI / 2, top(x0)], [x1, -Math.PI / 2, top(x1)]]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(D, h), paper.clone());
      side.material.map = paperTex.clone(); side.material.map.repeat.set(0.55 * D, 0.55 * h);
      g.add(at(side, x + (turn > 0 ? 0.062 : -0.062), r.y + h / 2, -D / 2, 0, turn, 0));
    }
    const ft = floorTex[name]; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(w / 3, 0.9);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, D), mat('#ffffff', 0.55, { map: ft })); g.add(at(floor, (x0 + x1) / 2, r.y + 0.002, -D / 2, -Math.PI / 2, 0, 0));
    // Skirting along the back, in pieces between the doors.
    let from = 0.06; for (const [hx, , hw] of [...holes, [w - 0.06, 0, 0]]) { const l = hx - 0.09 - from; if (l > 0.03) g.add(at(box(l, 0.13, 0.035, white, 0.008), x0 + from + l / 2, r.y + 0.065, -D + 0.017)); from = hx + hw + 0.09; }
    if (!attic) g.add(at(box(w - 0.12, 0.07, 0.06, white, 0.015), (x0 + x1) / 2, r.y + r.h - 0.04, -D + 0.03));
    const lamp = lampShade({ hall: '#c8472a', terminal: '#22352f', about: '#f1e3c8', projects: '#e2a93f', feats: '#2f5d62', home: '#f3e6cf', resume: '#b5452f' }[name]);
    at(lamp, r.lamp[0], r.lamp[1], r.lamp[2]); g.add(lamp); lamps[name] = lamp.userData.glow;
    house.add(g); r.group = g;
  }

  // The hall: five doors, one for each project on the front page, and none of them has a handle.
  moving.hallDoors = PROJECTS.map((name, i) => {
    const x = HALLDOOR.x(i), leaf = door(HALLDOOR.w, HALLDOOR.h, '#d9501e', false);
    house.add(at(leaf, x, 0, -D - 0.03), at(frameAround(HALLDOOR.w, HALLDOOR.h, '#f7f2e6'), x, 0, -D));
    house.add(at(plate(name, 0.72, 0.25, { size: name.includes('\n') ? 56 : 64 }), x + HALLDOOR.w / 2, HALLDOOR.h + 0.33, -D + 0.02));
    // What is behind it: a little lit cupboard with the project's light in it.
    const inside = mat('#ffe7b0', 1, { side: THREE.BackSide, emissive: '#ffc766', emissiveIntensity: 0.0 });
    house.add(at(new THREE.Mesh(new THREE.BoxGeometry(HALLDOOR.w + 0.1, HALLDOOR.h + 0.1, 0.7), inside), x + HALLDOOR.w / 2, HALLDOOR.h / 2, -D - 0.45));
    leaf.userData.inside = inside;
    return leaf;
  });
  house.add(at(picture(tex.index, 1.7, 1.2), -4.71, 1.45, -1.35, 0, Math.PI / 2, 0));
  house.add(at(rug(3.6, 1.05, '#8c2f22', '#e9c98f'), -1.75, 0.012, -1.15));
  house.add(at(plant(1.25), 1.3, 0, -2.35));
  { const stand = new THREE.Group(), m = mat('#4a2f1c', 0.5); stand.add(at(tube(0.02, 0.025, 1.5, m), 0, 0.75, 0), at(tube(0.16, 0.18, 0.04, m), 0, 0.02, 0)); for (let i = 0; i < 4; i++) { const h = tube(0.012, 0.012, 0.22, m, 12); stand.add(at(h, Math.cos(i * 1.57) * 0.08, 1.42, Math.sin(i * 1.57) * 0.08, Math.sin(i * 1.57) * 0.8, 0, -Math.cos(i * 1.57) * 0.8)); } house.add(at(stand, -4.52, 0, -0.75)); }

  // The terminal: an old machine on a desk, and a door that can only be used from outside.
  { const desk = table(1.25, 0.66, 0.6, '#6b5138'); house.add(at(desk, 2.45, 0, -2.2));
    const pc = new THREE.Group(), shell = mat('#d8cdb2', 0.55);
    pc.add(at(box(0.74, 0.6, 0.5, shell, 0.05), 0, 0.36, 0), at(box(0.6, 0.45, 0.04, mat('#23211d', 0.4), 0.03), 0, 0.39, 0.245));
    const screen = mat('#0a1a10', 0.3, { map: tex.terminal, emissive: '#ffffff', emissiveMap: tex.terminal, emissiveIntensity: 1.5 }); const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.38), screen); pc.add(at(scr, 0, 0.39, 0.267)); frames.set(tex.terminal, scr);
    pc.add(at(box(0.78, 0.07, 0.3, shell, 0.02), 0, 0.035, 0.42)); for (let i = 0; i < 40; i++) pc.add(at(box(0.055, 0.022, 0.045, mat(i === 10 ? '#2fae72' : '#f2ead6', 0.5), 0.008), -0.34 + (i % 10) * 0.075, 0.078, 0.33 + Math.floor(i / 10) * 0.058));
    house.add(at(pc, 2.45, 0.69, -2.25)); moving.screen = screen; }
  { const { x, w, h } = CELL, leaf = door(w, h, '#7d8f86', false); house.add(at(leaf, x, 0, -D - 0.03), at(frameAround(w, h, '#a9b3a4'), x, 0, -D)); moving.cell = leaf;
    // A handle, but on the far side only.
    leaf.add(at(ball(0.04, mat('#e8c46a', 0.25)), w - 0.09, h * 0.47, -0.08));
    house.add(at(plate('terminal', 0.6, 0.2, { size: 70, back: '#14211b', ink: '#7dffb0', edge: '#7dffb0' }), x + w / 2, h + 0.27, -D + 0.02));
    house.add(at(new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.9), mat('#c9b58c', 1, { side: THREE.BackSide, emissive: '#e8c080', emissiveIntensity: 0.25 })), x + w / 2, h / 2, -D - 0.55)); }
  // Chalk marks, one for each press of the key.
  moving.chalk = Array.from({ length: 12 }, (_, i) => { const five = i % 5 === 4, m = box(five ? 0.36 : 0.018, five ? 0.018 : 0.2, 0.008, mat('#f4f1e4', 1, { emissive: '#f4f1e4', emissiveIntensity: 0.18 }), 0.004); const k = Math.floor(i / 5); at(m, 2.98 + k * 0.0 + (five ? 0.14 : (i % 5) * 0.07) - 0.72 + k * 0.42, five ? 1.72 : 1.72, -D + 0.008, 0, 0, five ? 0.5 : (random(i) - 0.5) * 0.18); house.add(m); return m; });

  // About: a sitting room, and a door whose sign says one thing on the front and another on the back.
  { const y = ROOMS.about.y, leaf = door(0.72, 1.55, '#7a3b34', true); house.add(at(leaf, -2.75, y, -D + 0.04), at(frameAround(0.72, 1.55, '#f7ead6'), -2.75, y, -D + 0.02));
    const chair = new THREE.Group(), m = mat('#2f5d62', 0.95); chair.add(at(box(0.72, 0.26, 0.62, m, 0.09), 0, 0.26, 0), at(box(0.72, 0.7, 0.2, m, 0.09), 0, 0.55, -0.27), at(box(0.17, 0.46, 0.62, m, 0.07), -0.36, 0.36, 0), at(box(0.17, 0.46, 0.62, m, 0.07), 0.36, 0.36, 0)); house.add(at(chair, -4.15, y, -1.95, 0, 0.42, 0));
    house.add(at(picture(tex.about, 1.05, 0.74), -3.85, y + 1.52, -D + 0.03), at(rug(1.7, 0.9, '#efe0c0', '#a8503e'), -3.3, y + 0.012, -1.3), at(plant(1), -1.92, y, -2.3));
    // The sign turns on a brass rod.
    const sign = new THREE.Group(); sign.add(at(plate('cd about', 0.78, 0.27, { size: 104, font: 'Mono', back: '#14211b', ink: '#7dffb0', edge: '#0c1410' }, 0.035), 0, -0.17, 0)); const rod = tube(0.012, 0.012, 0.9, mat('#e8c46a', 0.3)); sign.add(at(rod, 0, 0, 0, 0, 0, Math.PI / 2));
    const other = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.27), mat('#ffffff', 0.6, { map: words('About page', { size: 92, w: 499, h: 173, back: '#f6ecd6', ink: '#c1301c', edge: '#c1301c' }) })); sign.add(at(other, 0, -0.17, -0.0185, 0, Math.PI, Math.PI));
    house.add(at(sign, -2.39, y + 1.98, -D + 0.32)); moving.sign = sign; }

  // Projects: a workbench.
  { const y = ROOMS.projects.y; house.add(at(picture(tex.projects, 1.1, 0.77), 0.86, y + 1.5, -D + 0.03));
    house.add(at(table(2.1, 0.62, 0.62, '#b98a55'), -0.1, y, -2.15)); const vise = mat('#36454f', 0.4);
    house.add(at(box(0.26, 0.17, 0.2, vise, 0.02), -0.85, y + 0.73, -2.05), at(tube(0.016, 0.016, 0.3, mat('#cfd6da', 0.3)), -0.85, y + 0.75, -1.9, Math.PI / 2, 0, 0));
    for (let i = 0; i < 2; i++) house.add(at(box(0.3 - i * 0.03, 0.18, 0.28, mat(['#e2a93f', '#b5452f', '#efe4cc', '#5b4a7a'][i], 0.8), 0.015), 0.62, y + 0.74 + i * 0.185, -2.15, 0, i * 0.2 - 0.2, 0));
    house.add(at(box(0.52, 0.46, 0.48, mat('#c79a62', 0.85), 0.012), 1.18, y + 0.23, -1.5, 0, 0.3, 0), at(box(0.36, 0.32, 0.36, mat('#b5834c', 0.85), 0.012), 1.2, y + 0.62, -1.5, 0, -0.2, 0));
    for (let i = 0; i < 3; i++) house.add(at(tube(0.05 - i * 0.008, 0.05 - i * 0.008, 0.16 + i * 0.05, mat(['#efe4cc', '#7fb0a8', '#d9501e'][i], 0.6)), -0.35 + i * 0.16, y + 0.74 + i * 0.02, -2.2)); }

  // Accomplishments: a shelf of cups.
  { const y = ROOMS.feats.y, m = mat('#6b3f22', 0.6); house.add(at(picture(tex.feats, 0.98, 0.69), 2.35, y + 1.5, -D + 0.03));
    for (const h of [0.72, 1.28]) house.add(at(box(1.5, 0.05, 0.3, m, 0.01), 3.85, y + h, -D + 0.16));
    [[3.35, 0.745, 1], [3.85, 0.745, 1.25], [4.35, 0.745, 0.95], [3.55, 1.305, 0.9], [4.12, 1.305, 1.1]].forEach(([x, h, s], i) => house.add(at(cup(s, ['#e8bb4d', '#e8bb4d', '#c9ced2', '#c98a5a', '#e8bb4d'][i]), x, y + h, -D + 0.17)));
    house.add(at(box(1.4, 0.4, 0.5, mat('#2f5d62', 0.9), 0.07), 2.5, y + 0.22, -2.2), at(box(1.4, 0.1, 0.5, mat('#e9dcc0', 0.95), 0.05), 2.5, y + 0.46, -2.2), at(rug(1.6, 0.8, '#5a2b4a', '#e9c98f'), 3.3, y + 0.012, -1.2)); }

  // Home: a bed under the roof. Resume: a desk with papers.
  { const y = ROOMS.home.y; const bed = new THREE.Group(), wood = mat('#8a5a34', 0.6); bed.add(at(box(1.25, 0.2, 0.75, wood, 0.03), 0, 0.2, 0), at(box(1.2, 0.17, 0.7, mat('#f5efe0', 0.95), 0.07), 0, 0.35, 0), at(box(0.82, 0.19, 0.74, mat('#b5452f', 0.95), 0.07), 0.2, 0.37, 0), at(box(0.28, 0.12, 0.46, mat('#ffffff', 0.95), 0.055), -0.42, 0.47, 0), at(box(0.06, 0.62, 0.78, wood, 0.025), -0.63, 0.34, 0)); house.add(at(bed, -1.6, y, -2.15), at(picture(tex.home, 0.86, 0.6), -0.68, y + 1.32, -D + 0.03), at(rug(1.1, 0.7, '#f0e2c2', '#5b7bb0'), -1.1, y + 0.012, -1.25), at(books(6, 4), -0.62, y + 0.42, -2.45), at(box(0.42, 0.4, 0.3, wood, 0.02), -0.5, y + 0.2, -2.45)); }
  { const y = ROOMS.resume.y; house.add(at(table(1.3, 0.6, 0.55, '#7a5233'), 1.45, y, -2.2), at(picture(tex.resume, 0.86, 0.6), 0.75, y + 1.32, -D + 0.03)); const pile = mat('#fbf7ec', 0.9); for (let i = 0; i < 9; i++) house.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.008, 0.4), pile), 1.2 + random(i) * 0.02, y + 0.635 + i * 0.009, -2.15, 0, random(i + 5) * 0.3 - 0.15, 0)); house.add(at(books(8, 20), 1.55, y + 0.63, -2.25)); const stool = new THREE.Group(); stool.add(at(tube(0.17, 0.17, 0.05, mat('#b5452f', 0.8)), 0, 0.4, 0)); for (let i = 0; i < 3; i++) stool.add(at(tube(0.017, 0.017, 0.42, mat('#4a2f1c'), 12), Math.cos(i * 2.1) * 0.11, 0.2, Math.sin(i * 2.1) * 0.11, Math.sin(i * 2.1) * 0.15, 0, -Math.cos(i * 2.1) * 0.15)); house.add(at(stool, 1.45, y, -1.55)); }

  // Floors and walls between the rooms, seen from the front as cut edges.
  const slab = (x0, x1, y, h = 0.12) => house.add(at(box(x1 - x0, h, D + 0.1, cream, 0.012), (x0 + x1) / 2, y, -D / 2));
  slab(-4.92, 4.92, -0.06); slab(-4.92, 4.92, 2.56); slab(-5.0, 5.0, 4.98);
  const post = (x, y0, y1) => house.add(at(box(0.12, y1 - y0, D + 0.08, cream, 0.012), x, (y0 + y1) / 2, -D / 2));
  post(-4.86, 0, 4.92); post(4.86, 0, 4.92); post(1.6, 0, 2.5); post(-1.6, 2.62, 4.92); post(1.6, 2.62, 4.92);
  post(0, 5.04, 8.05); post(-2.76, 5.04, slopeAt(2.76) - 0.1); post(2.76, 5.04, slopeAt(2.76) - 0.1);
  house.add(at(box(9.84, 5.0, 0.1, cream, 0.01), 0, 2.45, -D - 1.45));
  // The gable at the back, behind the rooms under the roof.
  { const g = wall(0, 0, cream, [], 0.06, [[-4.9, 4.98], [4.9, 4.98], [4.9, slopeAt(4.9)], [0, PEAK], [-4.9, slopeAt(4.9)]]); g.position.z = -D - 0.17; house.add(g); }
  // The roof, shingle by shingle.
  const angle = Math.atan2(PEAK - EAVE, HALF), long = Math.hypot(PEAK - EAVE, HALF) + 0.25;
  const shingles = ['#3d5563', '#35505f', '#476272', '#3a4c5b'].map((c) => mat(c, 0.85));
  for (const side of [-1, 1]) {
    const roof = new THREE.Group();
    roof.add(at(box(long, 0.1, D + 0.5, mat('#e9dfca', 0.8), 0.01), long / 2 - 0.02, 0.0, 0));
    const n = 17;
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) roof.add(at(box(long / n + 0.09, 0.028, 0.345, shingles[Math.floor(random(i * 9 + k + side) * 4)], 0.008), (i + 0.5) * (long / n), 0.075 + 0.0, -1.42 + k * 0.355 + (i % 2) * 0.05 - 0.03, 0, 0, 0.045));
    // The roof runs down from the ridge to the eave.
    const holder = new THREE.Group(); holder.add(roof); at(holder, 0, PEAK + 0.02, -D / 2 - 0.02); holder.rotation.set(0, side < 0 ? Math.PI : 0, -angle, 'YXZ'); house.add(holder);
  }
  house.add(at(box(0.2, 0.13, D + 0.56, mat('#2d3f4b', 0.8), 0.05), 0, PEAK + 0.1, -D / 2));
  { const brick = mat('#ffffff', 0.95, { map: paint(256, 256, (c) => { c.fillStyle = '#d9c7ae'; c.fillRect(0, 0, 256, 256); for (let r = 0; r < 8; r++) for (let b = -1; b < 4; b++) { c.fillStyle = shade('#a84d38', 0.8 + random(r * 5 + b) * 0.4); c.fillRect(b * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); } }) }); house.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.7, 0.55), brick), 2.9, 7.5, -1.7), at(box(0.76, 0.12, 0.68, cream, 0.02), 2.9, 8.38, -1.7), at(tube(0.12, 0.14, 0.26, mat('#c4623f', 0.8)), 2.9, 8.55, -1.7)); }

  // The front, in two halves that open like a cupboard.
  const boards = paint(64, 512, (c) => { for (let i = 0; i < 8; i++) { const g = c.createLinearGradient(0, i * 64, 0, i * 64 + 64); g.addColorStop(0, '#f3ead7'); g.addColorStop(0.86, '#e8dcc4'); g.addColorStop(0.9, '#a99a80'); g.addColorStop(1, '#d9ccb2'); c.fillStyle = g; c.fillRect(0, i * 64, 64, 64); } }, [1, 0.82]);
  const siding = mat('#ffffff', 0.8, { map: boards }), inside = mat('#d9ccb2', 0.9), trim = mat('#fbf6ea', 0.55), sash = mat('#c8472a', 0.55);
  const pane = mat('#bcd3dd', 0.1, { transparent: true, opacity: 0.16 });
  moving.front = [-1, 1].map((side) => {
    const g = new THREE.Group(), edge = 4.95, open = side < 0 ? [[-3.95, 0.62, 0.95, 1.25], [-0.98 - 0.42, 0, 0.92, 1.95, 1], [-3.75, 3.12, 0.85, 1.25], [-1.55, 3.12, 0.85, 1.25], [-1.52, 5.55, 0.8, 1.15, 1]] : [[0.62, 0.62, 0.95, 1.25], [2.95, 0.625, 0.95, 1.25], [0.69, 3.12, 0.85, 1.25], [3.0, 3.125, 0.85, 1.25], [0.75, 5.55, 0.8, 1.15, 1]];
    const line = side < 0 ? [[-edge, -0.12], [0, -0.12], [0, PEAK - 0.08], [-edge, slopeAt(edge) - 0.08]] : [[0, -0.12], [edge, -0.12], [edge, slopeAt(edge) - 0.08], [0, PEAK - 0.08]];
    // The right half is cut as a left one and turned over: cut directly, three of its windows stay half closed.
    const flip = side > 0, shell = wall(0, 0, [siding, inside], flip ? open.map(([x, y, w, ...o]) => [-x - w, y, w, ...o]) : open, 0.1, flip ? line.map(([x, y]) => [-x, y]).reverse() : line); shell.position.z = 0; g.add(shell);
    if (flip) { const q = shell.geometry; for (const n of ['position', 'normal']) { const v = q.attributes[n]; for (let i = 0; i < v.count; i++) v.setX(i, -v.getX(i)); } for (const v of Object.values(q.attributes)) for (let i = 0; i < v.count; i += 3) for (let c = 0; c < v.itemSize; c++) { const b = v.getComponent(i + 1, c); v.setComponent(i + 1, c, v.getComponent(i + 2, c)); v.setComponent(i + 2, c, b); } }
    for (const [x, y, w, h, round] of open) {
      if (y === 0) { const leaf = door(w - 0.04, h - 0.42, '#2f5d62', true); moving.frontDoor = leaf; g.add(at(leaf, x + 0.02, 0, 0.05), at(box(w, 0.07, 0.08, mat('#fbf6ea', 0.55), 0.01), x + w / 2, h - 0.39, 0.06), at(new THREE.Mesh(new THREE.CircleGeometry(w / 2 - 0.03, 40, 0, Math.PI), mat('#ffe2ac', 1, { emissive: '#ffcf87', emissiveIntensity: 0.9 })), x + w / 2, h - 0.46 + 0.02, 0.04)); // The arch above it is closed by a fanlight.
        g.add(at(box(w + 0.34, 0.12, 0.42, mat('#b9ad98', 0.9), 0.02), x + w / 2, -0.07, 0.25)); g.add(at(plate('keerthivasan.site', 1.15, 0.24, { size: 78 }), x + w / 2, h + 0.3, 0.13)); const f = frameAround(w, h, '#fbf6ea'); g.add(at(f, x, 0, 0.1)); continue; }
      g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), pane), x + w / 2, y + h / 2, 0.05));
      const cross = [[0.035, h, 0, 0], [w, 0.035, 0, 0.06]]; for (const [a, b, dx, dy] of cross) g.add(at(box(a, b, 0.04, sash, 0.005), x + w / 2 + dx, y + h / 2 + dy, 0.06));
      if (!round) { g.add(at(frameAround(w, h, '#fbf6ea'), x, y, 0.1), at(box(w + 0.3, 0.07, 0.17, trim, 0.012), x + w / 2, y - 0.035, 0.15)); if (y < 5) for (const k of [-1, 1]) { const s = box(0.3, h, 0.045, mat('#2f5d62', 0.7), 0.01); g.add(at(s, x + w / 2 + k * (w / 2 + 0.25), y + h / 2, 0.13)); for (let q = 0; q < 9; q++) g.add(at(box(0.22, 0.028, 0.02, mat('#264d52', 0.7), 0.004), x + w / 2 + k * (w / 2 + 0.25), y + 0.12 + (q * (h - 0.24)) / 8, 0.16, 0.5, 0, 0)); } if (y < 1) { g.add(at(box(w, 0.16, 0.2, mat('#7a5233', 0.8), 0.02), x + w / 2, y - 0.16, 0.24)); for (let q = 0; q < 8; q++) g.add(at(ball(0.062, mat(['#d9501e', '#f2c14e', '#e98a9a', '#5e8a4e'][q % 4], 0.9)), x + 0.08 + (q * (w - 0.16)) / 7, y - 0.05 + random(q) * 0.05, 0.24 + random(q + 3) * 0.05)); } }
      else { const ring = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + 0.035, 0.045, 14, 40, Math.PI), trim); g.add(at(ring, x + w / 2, y + h - w / 2, 0.11), at(box(0.08, h - w / 2, 0.08, trim, 0.01), x - 0.035, y + (h - w / 2) / 2, 0.11), at(box(0.08, h - w / 2, 0.08, trim, 0.01), x + w + 0.035, y + (h - w / 2) / 2, 0.11), at(box(w + 0.3, 0.07, 0.17, trim, 0.012), x + w / 2, y - 0.035, 0.15)); }
    }
    // Board along the slope of the gable.
    const barge = box(long + 0.02, 0.2, 0.08, trim, 0.012); g.add(at(barge, side * (HALF / 2 + 0.06), (PEAK + EAVE) / 2 - 0.1, 0.16, 0, 0, -side * angle));
    for (const y of [2.5, 4.95]) g.add(at(box(4.93, 0.13, 0.06, trim, 0.012), side * 2.475, y, 0.13));
    g.add(at(box(0.16, 5.0, 0.07, trim, 0.012), side * 4.87, 2.45, 0.13));
    // Turn it about its outer edge.
    const hinge = new THREE.Group(); at(hinge, side * edge, 0, 0.02); g.position.x = -side * edge; hinge.add(g); house.add(hinge); return hinge;
  });

  // The ground: a round board with felt grass, a path, two bushes and a letterbox.
  const ground = new THREE.Group();
  ground.add(at(tube(9.6, 9.75, 0.34, mat('#7a5233', 0.55), 128), 0, -0.36, -0.4), at(tube(9.35, 9.35, 0.05, mat('#ffffff', 1, { map: paint(1024, 1024, (c) => { c.fillStyle = '#5d7f49'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 26000; i++) { c.fillStyle = random(i) > 0.5 ? 'rgba(150,185,105,.28)' : 'rgba(32,58,28,.26)'; c.fillRect(random(i + 0.3) * 1024, random(i + 0.7) * 1024, 2, 3); } }) }), 128), 0, -0.175, -0.4));
  for (let i = 0; i < 6; i++) ground.add(at(tube(0.36 - random(i) * 0.05, 0.38, 0.05, mat(i % 2 ? '#c9bca4' : '#b9ab92', 0.9)), -0.93 + Math.sin(i * 1.1) * 0.16, -0.14, 1.0 + i * 0.82));
  for (const [x, z, s] of [[-6.4, -0.9, 0.9], [-7.2, 0.3, 0.6], [6.5, -1.1, 1.0], [7.4, 0.1, 0.62], [5.9, 0.2, 0.45]]) for (let q = 0; q < 6; q++) ground.add(at(ball(0.46 * s, mat(q % 2 ? '#4b6f3e' : '#5a8049', 1)), x + Math.cos(q * 1.05) * 0.34 * s, 0.12 + (q === 0 ? 0.45 : 0.16) * s, z + Math.sin(q * 1.05) * 0.34 * s));
  return { house, ground, moving, lamps };
}

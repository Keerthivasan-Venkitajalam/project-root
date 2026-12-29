// Four wooden inspectors and the things they work with.
import * as THREE from 'three';
import { at, ball, box, mat, paint, plate, tube } from './house.mjs';

export const COATS = { aesthetic: '#2c6fd6', flow: '#f0a417', access: '#d8352a', persona: '#179a62' };
const wood = '#e6b983';
export function person(who) {
  const g = new THREE.Group(), coat = mat(COATS[who], 0.42), dark = mat(`#${new THREE.Color(COATS[who]).multiplyScalar(0.6).getHexString()}`, 0.5);
  const shape = [[0, 0], [0.19, 0], [0.205, 0.02], [0.2, 0.16], [0.17, 0.36], [0.125, 0.5], [0.085, 0.56], [0, 0.58]].map((p) => new THREE.Vector2(...p));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(shape.slice(2)).getPoints(30), 56), coat), at(tube(0.2, 0.2, 0.03, mat(wood, 0.6), 56), 0, 0.012, 0));
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.02, 14, 40), mat('#f7f2e6', 0.7)); g.add(at(collar, 0, 0.545, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 3; i++) g.add(at(ball(0.014, mat('#f7f2e6', 0.4)), 0, 0.42 - i * 0.1, 0.153 + i * 0.022));
  const head = new THREE.Group(); at(head, 0, 0.69, 0); g.add(head); g.userData.head = head;
  head.add(ball(0.158, mat(wood, 0.5)));
  const ink = mat('#2b1a10', 0.35);
  g.userData.eyes = [-1, 1].map((k) => { const e = ball(0.019, ink); e.scale.y = 1.25; head.add(at(e, k * 0.055, 0.012, 0.147)); return e; });
  for (const k of [-1, 1]) { const c = ball(0.024, mat('#e58d6c', 0.8)); c.scale.z = 0.25; head.add(at(c, k * 0.092, -0.035, 0.124, 0, k * 0.6, 0)); }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0055, 8, 20, Math.PI * 0.8), ink); head.add(at(smile, 0, -0.036, 0.149, -0.25, 0, Math.PI * 1.1));
  // A bowler, as inspectors wear.
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.152, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), dark); hat.scale.y = 0.95; head.add(at(hat, 0, 0.066, -0.008, -0.08, 0, 0)); const brim = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.022, 12, 48), dark); brim.scale.z = 0.55; head.add(at(brim, 0, 0.07, -0.006, Math.PI / 2 - 0.08, 0, 0)); const band = tube(0.1545, 0.1545, 0.035, mat('#f7f2e6', 0.7), 48); head.add(at(band, 0, 0.096, -0.008, -0.08, 0, 0));
  const hand = new THREE.Group(); at(hand, 0.2, 0.33, 0.1); g.add(hand); g.userData.hand = hand; hand.add(ball(0.042, mat(wood, 0.5)));
  if (who === 'aesthetic') { // A folding rule.
    const y = mat('#f2cf4a', 0.5, { map: paint(256, 64, (c) => { c.fillStyle = '#f6d65a'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#2b2118'; for (let i = 0; i < 26; i++) c.fillRect(i * 10, 0, 2, i % 5 ? 20 : 36); }) }); [[0, 0.2, 0.15], [0.16, 0.36, -1.1], [0.3, 0.2, 0.2]].forEach(([x, h, r]) => hand.add(at(box(0.055, 0.42, 0.016, y, 0.004), x - 0.02, h, 0.03, 0, 0, r))); }
  if (who === 'flow') { // A lantern, to walk ahead with.
    const l = new THREE.Group(), b = mat('#3a2a1c', 0.4); const glow = mat('#ffe9b0', 1, { emissive: '#ffc35a', emissiveIntensity: 1.6 }); l.add(at(tube(0.05, 0.05, 0.11, glow), 0, 0, 0), at(tube(0.02, 0.07, 0.05, b), 0, 0.08, 0), at(tube(0.065, 0.065, 0.02, b), 0, -0.06, 0)); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 8, 24), b); l.add(at(ring, 0, 0.125, 0)); hand.add(at(l, 0.05, -0.13, 0.04)); }
  if (who === 'access') { // Headphones, and eyes that are closed.
    const m = mat('#23211d', 0.35); const arc = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.016, 12, 40, Math.PI), m); head.add(at(arc, 0, 0.03, 0)); for (const k of [-1, 1]) head.add(at(tube(0.062, 0.062, 0.05, m), k * 0.168, 0.0, 0, 0, 0, Math.PI / 2), at(tube(0.05, 0.05, 0.054, mat('#f7f2e6', 0.6)), k * 0.17, 0, 0, 0, 0, Math.PI / 2)); for (const e of g.userData.eyes) { e.scale.set(1.35, 0.2, 0.5); } hat.visible = band.visible = brim.visible = false; const hair = new THREE.Mesh(new THREE.SphereGeometry(0.163, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.46), mat('#4a2a18', 0.8)); head.add(at(hair, 0, 0.006, -0.012, -0.32, 0, 0)); }
  if (who === 'persona') { // One key from a keyboard, carried like a suitcase.
    const k = new THREE.Group(); const cap = box(0.24, 0.17, 0.08, mat('#f3ecdb', 0.45), 0.03); const face = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.12), mat('#ffffff', 0.5, { map: paint(256, 160, (c) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#23211d'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '96px Draft'; c.fillText('Tab', 128, 88); }) })); k.add(cap, at(face, 0, 0, 0.0412)); hand.add(at(k, 0.06, -0.12, 0.05)); }
  g.userData.who = who;
  return g;
}

/** The mouse pointer, as big as a door. */
export function pointer() {
  const outline = [[0, 0], [0, -1.0], [0.235, -0.79], [0.385, -1.13], [0.535, -1.065], [0.385, -0.735], [0.71, -0.71]], s = new THREE.Shape(outline.map((p) => new THREE.Vector2(...p)));
  const solid = (depth, bevel, m) => new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: 0.025, bevelSegments: 5 }), m);
  const g = new THREE.Group(), black = solid(0.1, 0.055, mat('#17150f', 0.35)), white = solid(0.15, 0.008, mat('#fffdf6', 0.3)); white.position.z = 0.0; g.add(black, white); return g;
}
/** A looking glass on a hook, and the padlock that keeps it there. */
export function glass() {
  const g = new THREE.Group(), brass = mat('#d9a441', 0.3), lens = mat('#dff1f5', 0.05, { transparent: true, opacity: 0.35 });
  const swing = new THREE.Group(); g.add(swing); swing.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 16, 48), brass), 0, -0.5, 0), at(new THREE.Mesh(new THREE.CircleGeometry(0.165, 48), lens), 0, -0.5, 0), at(tube(0.026, 0.034, 0.3, mat('#6b3f22', 0.5)), 0, -0.17, 0), at(ball(0.03, brass), 0, 0, 0));
  const lock = new THREE.Group(), red = mat('#c1301c', 0.4); lock.add(at(box(0.25, 0.2, 0.09, red, 0.03), 0, -0.1, 0), at(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.019, 12, 30, Math.PI), mat('#cfd6da', 0.25)), 0, 0.0, 0), at(tube(0.022, 0.022, 0.012, mat('#23211d')), 0, -0.09, 0.048, Math.PI / 2, 0, 0)); g.add(at(lock, 0, -0.3, 0.09)); g.userData.lock = lock; g.userData.swing = swing;
  return g;
}
/** A yellow slip with what was found. */
export function slip(rows, w = 0.9, h = 0.62) {
  const map = paint(1440, Math.round((1440 * h) / w), (c, cw, ch) => { c.fillStyle = '#ffdf5e'; c.fillRect(0, 0, cw, ch); c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(0, 0, cw, 90); let y = 165; for (const [size, ink, text, more] of rows) { c.fillStyle = ink; c.font = `${size > 100 ? '' : '600 '}${size}px ${size > 100 ? 'Draft' : 'Read'}`; c.fillText(text, 90, y); if (more) c.fillText(more, 450, y); y += size * 1.45; } });
  const g = new THREE.PlaneGeometry(w, h, 12, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.5 - p.getY(i) / h; p.setZ(i, 0.05 * k * k); } g.computeVertexNormals();
  return new THREE.Mesh(g, mat('#ffffff', 0.85, { map, side: THREE.DoubleSide }));
}

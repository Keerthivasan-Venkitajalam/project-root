// Where everything is at every moment: the camera, the light, the sheets and the instruments.
import * as THREE from 'three';
import { K, STOPS, TALL, TINT, X, Y, facts, rings } from './lab.mjs';
import { S, SCENES } from './lines.mjs';
import { RINGTIME, pressAt } from './times.mjs';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ramp = (t, a, b) => clamp((t - a) / (b - a)), ease = (k) => k * k * k * (k * (k * 6 - 15) + 10), E = (t, a, b) => ease(ramp(t, a, b)), out = (k) => 1 - (1 - k) ** 3;
export const inout = (t, a, b, c, d) => E(t, a, b) * (1 - E(t, c, d)), bell = (t, a, b) => Math.sin(Math.PI * ramp(t, a, b));

// ---- the camera. x, y: the point of the page it looks at. w: how many pixels of page fit across the picture. ox: how far to the right that point sits.
const BASE = { x: 640, y: 1000, w: 2000, yaw: 0, pitch: 0, ox: 0, oy: 0, z: 0, lens: 0.012 }, A = (d) => (d * Math.PI) / 180;
const cards = Object.fromEntries(facts.names.filter((n) => n.role === 'link' && n.h > 200).map((n) => [n.y < 3600 ? (n.x < 600 ? 'backends' : 'agents') : 'sandbox', n]));
const boardX = 640 + 2.3 / K;
export const pressed = (t) => { let n = 0; while (n < STOPS.length && t >= pressAt(n + 1)) n++; return n; };
const stopY = (t) => { const i = clamp(pressed(t) - 1, 0, STOPS.length - 1); return STOPS[i].y + STOPS[i].h / 2; }, follow = (t) => { let s = 0; for (let i = -12; i <= 12; i++) s += stopY(clamp(t + i * 0.06, 0, 9.8)); return clamp(s / 25, 330, 5300); };
const KEYS = (spots) => {
  const k = []; const add = (id, list) => list.forEach(([t, o]) => k.push([S[id] + t, { ...BASE, ...o }]));
  add('page', [[0, { y: 330, w: 1250, yaw: -4 }], [3.6, { y: 350, w: 1500, yaw: 4 }], [8.2, { y: 2500, w: 4600, yaw: 24, pitch: 2, ox: 0.06, lens: 0.03 }], [12.2, { y: 3330, w: 12600, yaw: 30, pitch: 3, ox: 0.13, lens: 0.04 }]]);
  add('layers', [[2.6, { x: 640, y: 700, w: 3300, yaw: -48, pitch: 7, z: 0.75, ox: 0.17, lens: 0.02 }], [10.4, { x: 640, y: 1050, w: 3600, yaw: -36, pitch: 5, z: 0.75, ox: 0.17, lens: 0.02 }]]);
  add('aesthetic', [[1.6, { y: 420, w: 2300, yaw: 14, pitch: 3, ox: 0.17 }], [6.4, { y: 2150, w: 2500, yaw: -10, pitch: 1, ox: 0.17 }], [8.6, { x: 1080, y: 74, w: 660, yaw: -5, ox: 0.17, lens: 0.004 }], [16.6, { x: 1080, y: 78, w: 600, yaw: 3, ox: 0.17, lens: 0.004 }]]);
  add('flow', [[1.4, { x: 900, y: 700, w: 3300, yaw: -30, pitch: 2, z: 0.3, ox: 0.12, lens: 0.015 }], [5.4, { x: 1450, y: 2880, w: 10600, yaw: -20, pitch: 2, z: 0.4, ox: 0.1, lens: 0.03 }], [7.2, { x: 170, y: 482, w: 900, yaw: -14, ox: 0.1, lens: 0.005 }], [8.2, { x: 200, y: 482, w: 860, yaw: -14, ox: 0.1, lens: 0.005 }], [9.9, { x: boardX, y: spots[0], w: 1250, yaw: -16, z: 0.75, ox: 0.06, lens: 0.005 }], [10.5, { x: boardX, y: spots[0] + 10, w: 1200, yaw: -15, z: 0.75, ox: 0.06, lens: 0.005 }], [12.1, { x: 505, y: 4512, w: 900, yaw: -12, ox: 0.1, lens: 0.005 }], [12.9, { x: 530, y: 4512, w: 860, yaw: -12, ox: 0.1, lens: 0.005 }], [14.4, { x: boardX, y: spots[1], w: 1250, yaw: -14, z: 0.75, ox: 0.17, lens: 0.005 }], [16.9, { x: boardX, y: spots[1] + 14, w: 1150, yaw: -10, z: 0.75, ox: 0.17, lens: 0.005 }]]);
  add('access', [[1.5, { y: 430, w: 2250, yaw: 12, pitch: 2, ox: 0.17 }], [4.6, { y: 470, w: 2150, yaw: 6, ox: 0.17 }], [7.2, { y: 1900, w: 3900, yaw: -14, ox: 0.17, lens: 0.02 }], [9.4, { y: 3835, w: 2150, yaw: -4, ox: 0.175 }], [13.0, { y: 3835, w: 2080, yaw: 2, ox: 0.175 }], [14.8, { x: 330, y: 3850, w: 1240, yaw: 5, ox: 0.18, lens: 0.006 }], [21.6, { x: 330, y: 3850, w: 1150, yaw: -2, ox: 0.18, lens: 0.006 }]]);
  add('persona', [[1.0, { y: 330, w: 2150, yaw: -8, ox: 0.17 }], [10.6, { y: 5000, w: 2150, yaw: 6, ox: 0.17 }], [12.4, { x: 952, y: 3682, w: 1120, yaw: 6, ox: 0.205, lens: 0.005 }], [19.2, { x: 952, y: 3686, w: 1040, yaw: -3, ox: 0.205, lens: 0.005 }], [21.4, { x: 462, y: 97, w: 330, yaw: -4, ox: 0.19, lens: 0.002 }], [29.0, { x: 462, y: 97, w: 280, yaw: 4, ox: 0.19, lens: 0.002 }]]);
  add('compare', [[1.6, { y: 330, w: 2150, yaw: 0, ox: 0.17 }], [3.4, { y: 330, w: 2100, yaw: 3, ox: 0.17 }], [4.5, { x: 1060, y: 60, w: 760, yaw: 4, ox: 0.18, lens: 0.004 }], [6.9, { x: 1130, y: 60, w: 740, yaw: 3, ox: 0.18, lens: 0.004 }], [7.8, { x: 770, y: 98, w: 700, ox: 0.18, lens: 0.004 }], [8.4, { x: 770, y: 98, w: 700, ox: 0.18, lens: 0.004 }], [9.2, { x: 150, y: 482, w: 740, ox: 0.18, lens: 0.004 }], [10.8, { x: 170, y: 482, w: 720, ox: 0.18, lens: 0.004 }], [12.1, { x: 590, y: 4512, w: 900, ox: 0.18, lens: 0.004 }], [14.4, { x: 600, y: 4512, w: 860, ox: 0.18, lens: 0.004 }], [17.0, { y: 2300, w: 5600, yaw: -16, pitch: 2, ox: 0.16, lens: 0.02 }]]);
  add('pages', [[4.2, { y: 2550, w: 17800, yaw: -5, pitch: 5, lens: 0.05 }], [12.0, { y: 2550, w: 17000, yaw: 5, pitch: 5, lens: 0.05 }]]);
  add('list', [[2.4, { y: 900, w: 3500, yaw: 38, pitch: 5, z: 0.3, ox: 0.23, lens: 0.02 }], [14.0, { y: 1150, w: 3600, yaw: 26, pitch: 4, z: 0.3, ox: 0.23, lens: 0.02 }]]);
  add('end', [[3.4, { y: 2650, w: 12000, yaw: 18, pitch: 3, ox: 0.2, lens: 0.04 }], [12.5, { y: 2650, w: 13200, yaw: 8, pitch: 3, ox: 0.2, lens: 0.04 }]]);
  return k;
};
export function makeSet(B) {
  const { L, plates, heads, near, outlines } = B, keys = KEYS([B.first, B.second].map((w) => (Y(0) - B.spotOf(w).y) / K)), up = new THREE.Vector3(0, 1, 0);
  /** The view at second T, softly from key to key. While the keyboard walks, the camera follows it. */
  const view = (T) => { let i = 0; while (i < keys.length - 1 && T >= keys[i + 1][0]) i++; const [ta, a] = keys[i], [tb, b] = keys[Math.min(i + 1, keys.length - 1)], k = tb > ta ? ease(ramp(T, ta, tb)) : 0, v = {}; for (const n in a) v[n] = n === 'w' ? Math.exp(mix(Math.log(a.w), Math.log(b.w), k)) : mix(a[n], b[n], k); const t = T - S.persona; if (t > 1 && t < 10.6) v.y = mix(v.y, follow(t), 1) * E(t, 1, 2.2) + 330 * (1 - E(t, 1, 2.2)); if (t >= 10.6 && t < 12.4) v.y = mix(follow(9.8), 3682, E(t, 10.6, 12.4)); return v; };
  const FOVX = A(32), c = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3();
  const camera = (T) => { const v = view(T), dist = (v.w * K) / 2 / Math.tan(FOVX / 2), y = A(v.yaw + Math.sin(T * 0.5) * 0.6), p = A(v.pitch); c.set(X(v.x), Y(v.y), v.z); dir.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); right.set(Math.cos(y), 0, -Math.sin(y)); c.addScaledVector(right, -v.ox * v.w * K).addScaledVector(up, v.oy * v.w * K); const eye = c.clone().addScaledVector(dir, dist); eye.y = Math.max(0.12, eye.y); return { eye: eye.toArray(), look: c.toArray(), fovx: FOVX, lens: v.lens, focus: dist, w: v.w }; };
  const parked = { aesthetic: -260, flow: 5900, access: -520, persona: 6100 }, hush = Object.keys(TINT);
  return function place(T) {
    const s = SCENES.findLast((x) => T >= x.start) ?? SCENES[0], id = s.id, t = T - s.start, is = (n) => id === n;
    // ---- how far the sheets are apart, and what is lit
    let apart = 0, page = 1, light = 1, up5 = [1, 1, 1, 1];
    if (is('page')) light = E(t, 0.25, 2.6);
    if (is('layers')) { up5 = [1.3, 2.55, 3.8, 5.05].map((a) => E(t, a, a + 1.1)); apart = 1 - E(t, 10.9, 12.4); if (t < 1.3) apart = 0.0001; }
    if (is('list')) apart = 0.42 * E(t, 1.4, 3) * (1 - E(t, 13.6, 14.9));
    const split = clamp(apart * 6) * (is('layers') ? E(t, 1.2, 1.7) : 1), ways = is('flow') ? inout(t, 0.4, 1.6, 17, 17.5) : 0;
    if (is('persona')) light = 1 + 1.1 * inout(t, 22.2, 23.6, 25.4, 26.8);
    // ---- X-ray: a window in which the picture is off
    const x = is('access') ? { on: E(t, 1.3, 2.4) * (1 - E(t, 21.6, 22.4)), full: E(t, 4.6, 6.6) } : { on: 0, full: 0 }, half = [mix(660, 700, x.full), mix(330, TALL * 0.62, x.full)], xy = mix(mix(-420, 420, E(t, 0.3, 1.6)), TALL / 2, x.full), show = is('access') ? inout(t, 16.2, 16.5, 18.6, 18.9) : 0;
    const dim = is('flow') ? mix(1, 0.16, ways * (1 - 0.7 * inout(t, 6.4, 7.2, 8.6, 9.4) - 0.7 * inout(t, 11.2, 12.1, 13.1, 13.9))) : is('list') ? mix(1, 0.35, clamp(apart * 2.4)) : is('end') ? mix(1, 0.32, E(t, 2, 5)) : is('pages') ? 0.9 : 1;
    const lit = light * dim, all = [B.paper, L.whole, L.ground, L.pictures, L.words, L.ways, L.names, ...Object.values(near), B.spaced, ...B.marks];
    for (const m of all) { const u = m.u; u.light.value = lit * 1.32; u.win.value.set(640, -9000, 10, 10); u.inA.value = u.outA.value = 1; u.rake.value = 0; u.ink.value = 0; u.soft.value = 6; u.op.value = 0; }
    B.paper.u.op.value = 1; B.paper.position.z = -0.004; B.paper.u.light.value = lit * mix(1.32, 0.022, split);
    L.whole.u.op.value = 1 - split; L.whole.position.z = 0;
    const Z = [0.34, 0.74, 1.14, 1.54].map((z, i) => z * apart * up5[i]);
    L.ground.position.z = 0.002; L.pictures.position.z = 0.004 + Z[0]; L.words.position.z = 0.006 + Z[1]; L.ways.position.z = 0.008 + Z[2]; L.names.position.z = 0.01 + Z[3];
    for (const [n, k, l] of [['ground', 1, 0.42], ['pictures', 1, 0.85], ['words', 1, 1.1]]) { L[n].u.op.value = split * k; L[n].u.light.value = lit * mix(1.32, l, split) * (is('list') ? 1.5 : 1); }
    L.words.u.ink.value = split; L.words.u.tint.value.set('#eef4ff').multiplyScalar(1.15);
    if (split > 0) { L.ways.u.op.value = split * up5[2]; L.ways.u.light.value = 1.3; L.names.u.op.value = split * up5[3]; L.names.u.light.value = 1.15; }
    const glow = (n) => (is('list') ? 1 : is('layers') ? 1 : 0); for (const [n, i, tint] of [['ground', -1, '#cfe2ff'], ['pictures', 0, TINT.aesthetic], ['words', 1, '#e8f0ff'], ['ways', 2, TINT.flow], ['names', 3, TINT.access]]) plates[n].set(L[n].position.z, split * glow(n) * (i < 0 ? 1 : up5[i]), tint);
    // Close-ups lie on top, as long as the page is whole.
    const cam = camera(T), close = clamp((2600 - cam.w) / 700) * (1 - split); for (const n in near) { near[n].u.op.value = close; near[n].position.z = 0.001; }
    B.spaced.position.z = 0.0016; B.spaced.u.op.value = is('persona') ? inout(t, 13.4, 14.2, 19.4, 20) : 0;
    B.marks.forEach((m, i) => { const r = rings[i]; m.position.z = 0.0016; m.u.win.value.set(r.x + r.w / 2, r.y + r.h / 2, r.w / 2 + 7, r.h / 2 + 7); m.u.outA.value = 0; m.u.soft.value = 1; m.u.op.value = is('compare') ? E(t, RINGTIME[i], RINGTIME[i] + 0.25) * (1 - E(t, 15.4, 16)) : 0; });
    if (ways) { L.ways.u.op.value = ways; L.ways.u.light.value = 1.2; L.ways.position.z = 0.004; }
    if (x.on > 0) { for (const m of [L.whole, B.paper, ...Object.values(near)]) { m.u.win.value.set(640, xy, half[0], half[1]); m.u.inA.value = m === B.paper ? 1 : 1 - x.on * (1 - 0); m.u.outA.value = 1; } B.paper.u.light.value = lit * mix(1.32, 0.018, x.on); if (!x.full) L.whole.u.outA.value = 1; L.names.u.op.value = x.on * (1 - show); L.names.u.win.value.set(640, xy, half[0], half[1]); L.names.u.outA.value = 0; L.names.u.light.value = 1.35; L.names.position.z = 0.012;
      if (show > 0) { const r = cards.backends; for (const m of [L.whole, near.cards]) { m.u.win.value.set(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2); m.u.inA.value = show; m.u.outA.value = 0; m.u.light.value = 1.2; } } }
    // ---- the instruments
    for (const n of hush) heads[n].visible = is('page') ? T > 8 : true;
    const put = (n, y, z = 0, xx = 640) => heads[n].position.set(X(xx), Y(y), z);
    for (const n of hush) put(n, parked[n]); heads.access.size(1.7, 0.8); heads.persona.position.z = 0.35; heads.persona.scale.setScalar(1); heads.persona.visible = false; heads.access.position.z = 0.16;
    if (is('aesthetic')) { const y = t < 6.8 ? mix(-160, 2500, E(t, 0.7, 6.6)) : mix(2500, 312, E(t, 6.6, 8.4)); put('aesthetic', y - 0); const rake = inout(t, 0.9, 1.6, 16.8, 17.4); for (const m of [L.whole, ...Object.values(near)]) { m.u.win.value.set(640, y - 486, 660, 420); m.u.rake.value = rake; m.u.soft.value = 30; } }
    if (is('flow')) put('flow', mix(5900, 2600, E(t, 0, 5)));
    if (is('access')) { const f = x.full; put('access', mix(xy, 420, 0), mix(0.16, 0.3, f)); heads.access.size(mix(1.66, 1.9, f), mix(0.83, 9, f)); heads.access.visible = f < 0.98; if (t < 0.3) heads.access.visible = false; }
    B.threads.u.op.value = ways; B.threads.u.grow.value = E(t, 0.6, 5.4) * 1.0; B.threads.u.focus.value = is('flow') ? E(t, 5.6, 6.8) : 0; B.threads.u.pulse.value = is('flow') ? (t < 11 ? mix(0, 1.1, ramp(t, 7.7, 9.9)) : mix(0.3, 1.1, ramp(t, 12.4, 14.4))) : -1; B.threads.visible = ways > 0; B.board.material.opacity = is('flow') ? E(t, 3, 5) * (1 - E(t, 17, 17.5)) : 0; B.board.visible = B.board.material.opacity > 0;
    // ---- lines of light
    const GREEN = '#00a34a', RED = '#e8261a', on = { glow: 1 }; let o = 0; const line = (r, colour, op, how) => { const m = outlines[o++]; m.u.tint.value.set(colour); m.put(r, op, how); }; const n = pressed(t);
    B.path.visible = is('persona') && t < 11.4; if (B.path.visible) { B.path.u.op.value = 0.8 * (1 - E(t, 10.4, 11.3)); B.path.u.grow.value = Math.max(0, n - 1) / (STOPS.length - 1); }
    if (is('persona') && t < 11.2 && n > 0) { const r = STOPS[n - 1]; line(r, GREEN, 1 - E(t, 10.4, 11), { wide: 3.4, pad: 5, glow: 1 }); if (n === 11) line(r, GREEN, 0.7 * bell(t, pressAt(11), pressAt(12)), { wide: 2, pad: 14, ...on }); }
    if (is('persona')) { const k = inout(t, 12.6, 13.4, 19, 19.6); line(B.agents, GREEN, k, { pad: 6, wide: 2.6, ...on }); const b = inout(t, 21.6, 22.3, 29.3, 29.9); line({ x: 424, y: 84, w: 46, h: 24 }, GREEN, b, { pad: 6, wide: 1.1, round: 20, ...on }); }
    if (is('aesthetic')) { const k = inout(t, 9.4, 10, 16.6, 17.2); line({ x: 992, y: 16, w: 97, h: 32 }, '#bfe0ff', k, { pad: 6, wide: 1.5 }); }
    if (is('flow')) { line(B.first, TINT.flow, inout(t, 6.6, 7.2, 9, 9.6), { pad: 7, wide: 2.4, round: 30 }); line(B.second, TINT.flow, inout(t, 11.4, 12, 13.8, 14.4), { pad: 7, wide: 2.4, round: 30 }); }
    if (is('access')) { line(cards.agents, TINT.access, inout(t, 9.6, 9.9, 11, 11.4), { pad: 6, wide: 3 }); line(cards.sandbox, TINT.access, inout(t, 11.3, 11.6, 12.8, 13.2), { pad: 6, wide: 3 }); line(cards.backends, TINT.access, inout(t, 13.1, 13.5, 21.4, 22), { pad: 6, wide: 3 }); }
    if (is('compare')) rings.forEach((r, i) => { const a = 0.9 + i * 0.16, gone = E(t, RINGTIME[i] - 0.05, RINGTIME[i] + 0.15); line(r, RED, E(t, a, a + 0.25) * (1 - gone), { pad: 7, ...on, wide: 2.6, round: r.h > 38 || r.y > 60 ? 30 : 10 }); });
    if (is('compare')) RINGTIME.forEach((a, i) => { const k = bell(t, a, a + 0.8); if (k > 0.01 && o < 12) line(rings[i], GREEN, k, { pad: 8 + 10 * ramp(t, a, a + 0.8), ...on, wide: 1.6, round: 40 }); });
    while (o < outlines.length) outlines[o++].visible = false;
    // ---- the other pages
    B.others.forEach((g, i) => { const on = is('pages') ? E(t, 1.6 + i * 0.32, 2.7 + i * 0.32) : is('compare') ? 0 : is('list') ? 1 - E(t, 0, 1.8) : 0; g.visible = on > 0.002; g.m.color.setScalar(on * 1.0); });
    return { cam, gain: 1, black: is('page') ? 1 - E(t, 0, 0.6) : is('end') ? E(t, 11.6, 12.4) : 0, glow: lit * mix(1, 0.25, split) * (1 - x.on * 0.9), tints: { aesthetic: is('aesthetic') ? 1 : 0.15, flow: ways, access: x.on, persona: is('persona') ? 1 : 0.1 }, page: lit };
  };
}

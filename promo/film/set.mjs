// Who stands where, moment by moment. place(T) puts everything where second T of the film wants it.
import * as THREE from 'three';
import { glass, person, pointer, slip } from './people.mjs';
import { at, box, CELL, D, HALLDOOR, mat, paint, plate, ROOMS, tube } from './house.mjs';
import { LENGTH, SCENES } from './lines.mjs';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const ramp = (t, a, b) => clamp((t - a) / (b - a)), ease = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 3;
const over = (k) => { const c = 1.7; return k <= 0 ? 0 : k >= 1 ? 1 : 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const bell = (t, a, b) => Math.sin(Math.PI * ramp(t, a, b));
/** A way through points: [[second, x, y, z, turn], …], walked in little hops. */
function walk(t, way, step = 0.36, high = 0.075) {
  let i = 0; while (i < way.length - 2 && t >= way[i + 1][0]) i++;
  const a = way[i], b = way[Math.min(i + 1, way.length - 1)], k = ramp(t, a[0], b[0] || a[0] + 1), moves = Math.hypot(b[1] - a[1], b[3] - a[3]) > 0.02;
  const n = Math.max(1, Math.round((b[0] - a[0]) / step)), f = (k * n) % 1, hop = moves && k > 0 && k < 1 ? 4 * f * (1 - f) * high : 0;
  const slow = moves ? (Math.floor(k * n) + ease(f)) / n : ease(k), kk = k >= 1 ? 1 : slow;
  return [mix(a[1], b[1], kk), mix(a[2], b[2], kk) + hop, mix(a[3], b[3], kk), mix(a[4], b[4], ease(clamp(k * 3)))];
}
const CREAM = '#fff3da', WHO = ['aesthetic', 'flow', 'access', 'persona'];

const lookOut = new THREE.PerspectiveCamera();
/** Where a point of the picture (0 to 1 across, 0 to 1 down) is in the house, on the plane z. `tall` is the height of the picture there. */
function spot(view, sx, sy, z) {
  lookOut.fov = view.fov; lookOut.aspect = 16 / 9; lookOut.position.set(...view.eye); lookOut.lookAt(...view.look); lookOut.updateProjectionMatrix(); lookOut.updateMatrixWorld();
  const hit = (a, b) => { const d = new THREE.Vector3(a * 2 - 1, 1 - b * 2, 0.5).unproject(lookOut).sub(lookOut.position); return d.multiplyScalar((z - lookOut.position.z) / d.z).add(lookOut.position); };
  const p = hit(sx, sy); return { x: p.x, y: p.y, tall: hit(sx, 0).y - hit(sx, 1).y };
}
/** Words that hang in the dark beside a room. Place and size are parts of the picture. */
function sign(lines, view, { x: sx, y: sy, z = 0.32, size = 0.1, from = 0, font = 'Draft', ink = CREAM }) {
  const px = 160, c = document.createElement('canvas').getContext('2d'); c.font = `${px}px ${font}`; const p = spot(view, sx, sy, z), high = size * p.tall;
  return lines.map((text, i) => {
    const w = Math.ceil(c.measureText(text).width) + 40, h = Math.ceil(px * 1.5), s = high / px;
    const map = paint(w, h, (k) => { k.font = `${px}px ${font}`; k.fillStyle = '#fff'; k.textBaseline = 'middle'; k.fillText(text, 20, h / 2); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * s, h * s), new THREE.MeshBasicMaterial({ map, transparent: true, color: ink, depthWrite: false }));
    m.userData.noShadow = true; m.renderOrder = 5;
    return { m, put(t, end) { const a = from + i * 0.55, k = out(ramp(t, a, a + 0.5)), gone = ramp(t, end - 0.35, end - 0.05); m.visible = k > 0 && gone < 1; m.material.opacity = k * (1 - gone); m.position.set(p.x + (w * s) / 2 - 20 * s, p.y - i * high * 1.2 - (1 - k) * 0.12, z); } };
  });
}
export default function ({ scene, built, cast }) {
  const { moving: m } = built, people = WHO.map((w) => cast(person(w))), things = [];
  const own = (o) => { scene.add(cast(o)); things.push(o); return o; };
  people.forEach(own);
  const mouse = own(pointer()), lens = own(glass()), words = {}, Y = Object.fromEntries(Object.entries(ROOMS).map(([k, r]) => [k, r.y]));
  const say = (id, list) => { (words[id] ??= []).push(...list); for (const w of list) own(w.m); };
    // Where the camera looks from. Rooms are visited in one long move, one lamp at a time.
  const V = (x, y, wide, dx = 0, dy = 0.25) => { const far = wide / (2 * Math.tan((15 * Math.PI) / 180) * (16 / 9)); return { eye: [x + dx, y + dy, far - 0.6], look: [x, y, -0.6], fov: 30, lens: 0.022, focus: far + 0.8 }; };
  const views = {
    hall: [V(-1.6, 2.28, 9.4, 0.6), V(-1.6, 2.28, 8.8, -0.2)], home: [V(-3.4, 6.25, 7.9, 0.8), V(-3.35, 6.2, 7.3, 0.2)], about: [V(-1.45, 3.75, 7.5, -0.7), V(-1.45, 3.75, 7.0, 0.1)],
    projects: [V(1.75, 3.75, 7.5, -0.8), V(1.75, 3.75, 7.0, -0.1)], feats: [V(1.45, 3.75, 7.5, 0.9), V(1.45, 3.75, 7.0, 0.2)], resume: [V(3.4, 6.25, 7.9, -0.8), V(3.35, 6.2, 7.3, -0.2)], terminal: [V(1.45, 1.4, 7.5, 0.8), V(1.45, 1.35, 7.0, 0.2)], limit: [V(-1.45, 3.75, 7.5, -0.5), V(-1.45, 3.75, 6.8, 0)],
    dusk: [{ eye: [-7, 2.2, 27], look: [-2.6, 4.0, -1], fov: 30, lens: 0.16, focus: 27 }, { eye: [-4.5, 2.6, 25], look: [-2.9, 3.9, -1], fov: 30, lens: 0.16, focus: 25.5 }],
    notes: [{ eye: [0.6, 4.2, 23.5], look: [0, 3.75, -1], fov: 30, lens: 0.08, focus: 23.5 }, { eye: [-6.2, 4.0, 26.5], look: [-5.0, 3.95, -1], fov: 30, lens: 0.08, focus: 27 }],
    end: [{ eye: [-6.2, 4.0, 26.5], look: [-5.0, 3.95, -1], fov: 30, lens: 0.1, focus: 27 }, { eye: [-5.2, 2.9, 25.5], look: [-3.9, 3.85, -1], fov: 30, lens: 0.12, focus: 26 }],
  };
  const words3 = (id, path, title, x, y, from, _, size = 0.1) => {
    const v = views[id][1]; if (path) say(id, sign([`keerthivasan.site${path}`], v, { x, y: y - 0.085, size: 0.033, from: 0.7, font: 'Mono', ink: '#8fe3b0' }));
    say(id, sign(title, v, { x, y, size, from }));
  };
  words3('dusk', null, ['A website', 'is a house.'], 0.07, 0.24, 1.0, null, 0.105);
  words3('hall', '/', ['Five doors.', 'No handles.'], 0.075, 0.17, 1.2, null);
  words3('home', '/home', ['Zoom is', 'locked.'], 0.07, 0.2, 1.0, null);
  say('about', sign(['Nothing.'], views.about[1], { x: 0.535, y: 0.398, size: 0.085, from: 4.5 }));
  words3('about', '/about', ['Say “cd about”.'], 0.535, 0.29, 1.3, null, 0.085);
  words3('projects', '/projects', ['Bigger words.', 'Same cards.'], 0.535, 0.29, 1.2, null, 0.09);
  words3('feats', '/feats', ['Ten places.', 'One name.'], 0.075, 0.29, 1.2, null);
  words3('resume', '/resume', ['It never', 'stops.'], 0.62, 0.2, 2.6, null);
  words3('terminal', '/terminal', ['Tab gets in.', 'Tab never', 'gets out.'], 0.07, 0.29, 1.0, null, 0.09);
  words3('notes', null, ['Measured.', 'Limit.', 'Fix.'], 0.06, 0.24, 5.0, null, 0.105);
  words3('limit', null, ['Is it beautiful?'], 0.535, 0.3, 0.7, null, 0.085); say('limit', sign(['No idea.'], views.limit[1], { x: 0.535, y: 0.45, size: 0.085, from: 2.4 })); say('limit', sign(['The armchair is level.'], views.limit[1], { x: 0.535, y: 0.65, size: 0.06, from: 5.0 }));
  words3('end', null, ['critwall'], 0.05, 0.25, 0.8, null, 0.17); say('end', sign(['github.com/Keerthivasan-Venkitajalam/critwall'], views.end[1], { x: 0.053, y: 0.352, size: 0.024, from: 2.0, font: 'Mono', ink: '#8fe3b0' }));

  // Small notes, one for each room, for the picture with all of them.
  const small = [['hall', -1.75, 1.05, -2.5], ['terminal', 2.3, 1.95, -2.55], ['about', -4.3, 0.5, -1.5], ['projects', -0.9, 1.75, -2.5], ['feats', 3.0, 1.75, -2.5], ['home', -2.0, 0.95, -2.5], ['resume', 2.05, 1.0, -2.5]].map(([r, x, y, z], i) => { const s = own(slip([[260, '#2b2118', '✕'], [90, '#5a4a12', '▬▬▬▬▬▬▬▬▬▬'], [90, '#5a4a12', '▬▬▬▬▬▬▬']], 0.62, 0.46)); s.position.set(x, Y[r] + y + 0.2, z); s.rotation.z = (i % 2 ? 1 : -1) * 0.07; Object.assign(s.material, { emissive: new THREE.Color('#ffffff'), emissiveMap: s.material.map, emissiveIntensity: 0.55 }); return s; });
  // The spoken words in the sitting room.
  const bubble = own(plate('“cd about”', 0.95, 0.3, { size: 100, font: 'Mono', back: '#cfc8b6', ink: '#1b140e', edge: '#cfc8b6' }, 0.03));
  // Three cards on the workbench. The words grow and the cards do not.
  const cards = [['Graphs and Neural Networks', 0], ['Agent Scrivener', 1], ['Hack Web3Conf · 1st Prize', 2]].map(([text, i]) => {
    const cv = Object.assign(document.createElement('canvas'), { width: 900, height: 270 }), map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16;
    const g = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.37), mat('#ffffff', 0.6, { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.0 })); g.add(box(1.3, 0.42, 0.05, mat('#e2a93f', 0.5), 0.02), at(face, 0, 0, 0.027)); at(own(g), -0.55 + (i === 1 ? 0.12 : 0), Y.projects + 1.8 - i * 0.43, -2.45);
    let last = -1; return (k) => { if (k === last) return; last = k; const c = cv.getContext('2d'); c.fillStyle = '#161616'; c.fillRect(0, 0, 900, 270); c.fillStyle = '#f3f3f3'; c.textBaseline = 'middle'; c.font = `600 ${mix(46, 150, k)}px Mono`; c.fillText(text, 40, 140); map.needsUpdate = true; };
  });
  const scraps = ['works', 'ener', 'rize'].map((s) => own(plate(s, 0.34, 0.17, { size: 58, font: 'Mono', back: '#161616', ink: '#f3f3f3', edge: '#161616' }, 0.03)));
  const tags = Array.from({ length: 10 }, (_, i) => { const g = new THREE.Group(); g.add(at(plate('view details', 0.44, 0.15, { size: 42, back: '#fff6df' }, 0.02), 0, -0.13, 0), at(tube(0.004, 0.004, 0.08, mat('#2b2118'), 8), 0, -0.02, 0)); at(own(g), 2.98 + (i % 5) * 0.455 - 0.02, Y.feats + (i < 5 ? 1.25 : 0.69), -D + 0.36); return g; });
  // A metronome that nobody wound up and nobody can stop.
  const metro = own(new THREE.Group()), rod = new THREE.Group();
  { const wood = mat('#8c3b22', 0.4), s = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.2, 0.56, 4), wood); metro.add(at(s, 0, 0.28, 0, 0, Math.PI / 4, 0), at(box(0.32, 0.05, 0.32, mat('#5a2614', 0.5), 0.01), 0, 0.02, 0)); rod.add(at(tube(0.008, 0.008, 0.56, mat('#e8c46a', 0.25), 12), 0, 0.28, 0), at(box(0.085, 0.07, 0.035, mat('#e8c46a', 0.25), 0.01), 0, 0.42, 0)); metro.add(at(rod, 0, 0.1, 0.165, -0.13, 0, 0)); at(metro, 1.42, Y.resume + 0.63, -2.02); metro.scale.setScalar(1.25); cast(metro); }

  const reach = (c) => c.focus ?? Math.hypot(...c.eye.map((v, i) => v - c.look[i]));
  const camAt = (a, b, k) => ({ eye: mix3(a.eye, b.eye, k), look: mix3(a.look, b.look, k), fov: mix(a.fov, b.fov, k), lens: mix(a.lens, b.lens, k), focus: mix(reach(a), reach(b), k) });
  const ORDER = ['hall', 'home', 'about', 'projects', 'feats', 'resume', 'terminal'];
  const all = (v) => Object.fromEntries(Object.keys(ROOMS).map((k) => [k, v]));
  const heads = (f) => people.forEach((p, i) => { p.userData.head.rotation.set(...(f(i) ?? [0, 0, 0])); });
  const only = (n, r) => heads((i) => (i === n ? r : null));

  function place(T) {
    const s = SCENES.findLast((x) => T >= x.start) ?? SCENES[0], end = s.gag ?? s.seconds, t = Math.min(T - s.start, end), id = s.id, k = t / end;
    // Everything back to where it belongs.
    for (const [w, list] of Object.entries(words)) for (const x of list) w === id ? x.put(t, id === 'end' ? 1e9 : end) : (x.m.visible = false);
    for (const p of [...people, mouse, bubble, ...scraps, ...small]) p.visible = false;
    for (const p of people) { p.scale.setScalar(1.12); p.userData.hand.position.set(0.2, 0.33, 0.1); p.userData.hand.rotation.set(0, 0, 0); }
    const wide = ['dusk', 'four', 'notes', 'end'].includes(id); for (const f of m.front) f.visible = wide;
    for (const d of m.hallDoors) { d.rotation.y = 0; d.userData.inside.emissiveIntensity = 0; }
    m.sign.rotation.x = 0; m.cell.rotation.y = 0; m.frontDoor.rotation.y = 0; for (const c of m.chalk) c.visible = false;
    for (const g of tags) g.rotation.z = Math.sin(T * 1.6 + g.position.x * 5) * 0.03;
    at(lens, -1.5, Y.home + 1.42, -D + 0.14); lens.scale.setScalar(1.25); lens.userData.swing.rotation.z = 0; lens.userData.lock.rotation.z = 0;
    const BEAT = Math.PI * 1.5; rod.rotation.z = Math.sin(T * BEAT) * 0.55; cards.forEach((c) => c(0)); heads(() => null);
    const put = (i, [x, y, z, r = 0]) => { people[i].visible = true; at(people[i], x, y, z, 0, r, 0); };
    let open = 0, L = { sky: 0.1, lamps: {}, gain: 1.5, back: '#0f1a26' };

    if (id === 'dusk') {
      const [a, b] = views.dusk;
      const lamps = {}; ['resume', 'about', 'hall', 'feats', 'home', 'terminal', 'projects'].forEach((r, i) => { lamps[r] = ramp(t, 0.5 + i * 0.38, 0.62 + i * 0.38); });
      L = { sky: 0.6, lamps, cam: camAt(a, b, ease(k)), gain: 1.15, black: 1 - ramp(t, 0, 0.9), keyPower: 1.9 };
      // The visitor everybody has in mind.
      const w = ease(ramp(t, 4.4, 6.7)); mouse.visible = t > 4.2; mouse.scale.setScalar(1.15 * (1 - 0.12 * bell(t, 6.9, 7.2))); at(mouse, mix(5.5, -0.72, w), mix(2.4, 0.92, w) + Math.sin(w * Math.PI) * 0.7, mix(6, 0.62, w), 0, mix(-0.5, 0, w), 0);
      m.frontDoor.rotation.y = 1.5 * ease(ramp(t, 7.1, 8.1));
    }
    if (id === 'four') {
      open = ease(ramp(t, 7.6, 10.6)); const c = ease(ramp(t, 6.4, 8.8)), from = { eye: [mix(-1.7, -0.6, ease(ramp(t, 0, 6.6))), 1.35, 11.6], look: [-0.45, 0.72, 3.4], fov: 24, lens: 0.07, focus: 8.2 }, to = { eye: [0.4, 4.0, 25.5], look: [0, 3.75, -1], fov: 30, lens: 0.1, focus: 26 };
      L = { sky: mix(0.62, 0.3, open), lamps: all(1), cam: camAt(from, to, c), gain: 1.2, keyPower: 1.8 };
      const X = [-1.95, -0.98, 0.0, 0.98]; people.forEach((_, i) => put(i, walk(t, [[0, X[i] - 5.5, -0.14, 3.5, 0.9], [0.9 + i * 0.35, X[i], -0.14, 3.45, 0.9], [1.6 + i * 0.35, X[i], -0.14, 3.45, 0.06], [7.4, X[i], -0.14, 3.45, 0.06], [8.2, X[i], -0.14, 3.45, Math.PI]], 0.3, 0.1)));
      // Each one shows what it carries when it is named.
      [3.0, 4.0, 5.1, 6.0].forEach((a, i) => { people[i].userData.hand.position.y += bell(t, a, a + 1) * 0.17; people[i].position.y += bell(t, a, a + 0.32) * 0.12; });
    }
    if (ORDER.includes(id)) {
      const n = ORDER.indexOf(id), [a, b] = views[id], before = ORDER[n - 1];
      L.cam = camAt(a, b, k); if (before) L.cam = camAt(views[before][1], L.cam, ease(ramp(t, 0, 0.95)));
      L.lamps = { [id]: before ? ramp(t, 0.35, 0.55) : ramp(t, 0.1, 0.3), ...(before ? { [before]: 1 - ramp(t, 0.1, 0.3) } : {}) };
      // The rest of the house is only just there.
      L.sky = 0.17;
    }
    if (id === 'hall') {
      const way = [[0, -5.2, 0, -1.5, 1.57]]; for (let i = 0; i < 5; i++) { const a = 1.0 + i * 0.86, x = HALLDOOR.x(i) + 0.37; way.push([a, x, 0, -1.6, 1.57], [a + 0.12, x, 0, -1.75, Math.PI], [a + 0.3, x, 0, -2.28, Math.PI], [a + 0.5, x, 0, -1.6, Math.PI]); } way.push([5.9, 0.75, 0, -1.5, -0.7], [20, 0.75, 0, -1.5, -0.7]);
      put(3, walk(t, way, 0.28)); const w = ease(ramp(t, 5.2, 6.3)), dx = HALLDOOR.x(2) + 0.42, press = bell(t, 6.4, 6.65); mouse.visible = t > 5.1; mouse.scale.setScalar(0.72 * (1 - 0.13 * press)); at(mouse, mix(2.2, dx, w), mix(3.6, 1.02, w), mix(2.4, -2.35 - press * 0.06, w) + ease(ramp(t, 6.75, 7.2)) * 0.6, 0, mix(-0.4, 0, w), 0);
      const d = m.hallDoors[2]; d.rotation.y = 1.75 * over(ramp(t, 6.6, 7.4)); d.userData.inside.emissiveIntensity = 0.8 * ramp(t, 6.6, 6.9); only(3, [t > 6.1 ? 0.16 : 0, t > 6.6 ? -0.25 : 0, 0.16 * ease(ramp(t, 6.9, 7.3))]);
    }
    if (id === 'home') {
      const y = Y.home, hit = [2.6, 3.4, 4.2]; put(3, walk(t, [[0, -0.35, y, -1.4, -1.3], [1.9, -1.12, y, -1.75, -1.3], [2.3, -1.12, y, -1.75, -2.75], [30, -1.12, y, -1.75, -2.75]])); for (const a of hit) people[3].position.y += bell(t, a, a + 0.42) * 0.36;
      let sw = 0; for (const a of hit) if (t > a + 0.2) sw += Math.sin((t - a - 0.2) * 13) * Math.exp(-(t - a - 0.2) * 2.6) * 0.3; lens.userData.swing.rotation.z = sw * 0.35; lens.userData.lock.rotation.z = sw * 1.7; const q = ease(ramp(t, 5, 5.5)); if (t > 5) people[3].rotation.y = mix(-2.75, -0.35, q); only(3, [mix(-0.32, 0.22, q), 0, 0]);
    }
    if (id === 'about') {
      const y = Y.about; put(2, walk(t, [[0, -4.6, y, -1.1, 1.4], [1.9, -3.05, y, -1.75, 1.4], [2.4, -3.05, y, -1.75, 2.5], [30, -3.05, y, -1.75, 2.5]])); for (const a of [2.9, 4.2]) people[2].position.y += bell(t, a, a + 0.3) * 0.08;
      const b = over(ramp(t, 2.9, 3.2)) * (1 - ramp(t, 5.4, 5.6)); bubble.visible = b > 0.01; bubble.scale.setScalar(Math.max(0.01, b * (1 + 0.12 * bell(t, 4.2, 4.5)))); at(bubble, -3.62, y + 1.42, -1.55, 0, 0.12, -0.03);
      m.sign.rotation.x = Math.PI * over(ramp(t, 5.7, 6.5)); only(2, [t > 5.6 ? -0.18 : 0, 0, t > 4.4 && t < 5.6 ? 0.2 : 0]);
    }
    if (id === 'projects') {
      const y = Y.projects, g = ease(ramp(t, 2.0, 4.0)); cards.forEach((c) => c(g)); put(0, walk(t, [[0, 1.2, y, -0.9, -1.4], [1.8, 0.5, y, -1.35, -1.4], [2.3, 0.5, y, -1.35, -2.6], [30, 0.5, y, -1.35, -2.6]]));
      people[0].userData.hand.position.y += 0.12 * Math.max(0, Math.sin(ramp(t, 4.6, 6) * Math.PI * 3)); scraps.forEach((p, i) => { const f = t - 3.55 - i * 0.22, fall = y + 1.8 - i * 0.43 - 2.9 * f * f, ground = y + 0.7; p.visible = f > 0; at(p, 0.2 + i * 0.05 + Math.min(f, 0.5) * 0.15, Math.max(ground, fall), -2.36 + Math.min(f, 0.6) * 0.42, fall <= ground ? -Math.PI / 2 : -f * 3, 0, 0.3 - i * 0.3); }); only(0, [-0.25, 0, 0]);
    }
    if (id === 'feats') {
      const y = Y.feats, X = [3.0, 4.4, 3.4, 4.1]; put(1, walk(t, [[0, 2.1, y, -1.0, 1.5], [1.5, X[0], y, -1.7, 1.5], [1.8, X[0], y, -1.7, Math.PI - 0.1], [2.5, X[0], y, -1.7, Math.PI], [3.4, X[1], y, -1.7, Math.PI], [3.9, X[1], y, -1.7, Math.PI], [4.6, X[2], y, -1.7, Math.PI], [5.0, X[2], y, -1.7, Math.PI], [5.4, X[3], y, -1.7, Math.PI], [5.9, X[3], y, -1.7, Math.PI], [6.5, 3.75, y, -1.45, 0.1], [30, 3.75, y, -1.45, 0.1]], 0.25)); only(1, [t < 6.2 ? -0.3 : 0.05, t > 1.9 && t < 6 ? Math.sin(t * 5) * 0.35 : 0, 0.2 * ease(ramp(t, 6.7, 7.1))]);
    }
    if (id === 'resume') {
      const y = Y.resume; [[0.5, -1.35, 2.5], [1.0, -0.95, 2.9], [1.62, -0.95, -2.95], [2.2, -1.35, -2.4]].forEach(([x, z, r], i) => put(i, [x, y, z, r])); // Four heads, one beat.
      heads((i) => [0.02, -Math.sin((T - 0.08 - i * 0.03) * BEAT) * 0.55 * ramp(t, 1.4, 2.4), -Math.sin((T - 0.08) * BEAT) * 0.12]);
    }
    if (id === 'terminal') {
      const when = []; for (let i = 0, a = 1.7; i < 12; i++) { when.push(a); a += mix(0.72, 0.36, i / 11); } const now = when.findLastIndex((w) => t >= w), bump = now < 0 ? 0 : bell(t, when[now], when[now] + 0.32), door = CELL.x + 0.38;
      put(3, walk(t, [[0, 2.7, 0, -1.5, 0.8], [1.3, door - 0.1, 0, -1.55, 0.8], [1.6, door - 0.1, 0, -1.55, Math.PI], [7.9, door - 0.1, 0, -1.55, Math.PI], [8.8, door - 1.12, 0, -1.6, 2 * Math.PI + 0.35], [30, door - 1.12, 0, -1.6, 2 * Math.PI + 0.35]])); people[3].position.z -= bump * 0.72; people[3].position.y += bump * 0.09; m.chalk.forEach((c, i) => { c.visible = i <= now; }); only(3, [0.28 * ease(ramp(t, 8.6, 9.1)), 0, 0]);
      // A last look at where the handle should be.
      L.cam = camAt(L.cam, { eye: [3.3, 1.15, 2.6], look: [3.72, 1.02, -2.7], fov: 30, lens: 0.05, focus: 5.2 }, ease(ramp(t, 8.8, 10.5))); if (t > 8.8) for (const w of words.terminal) w.put(t, 9.2);
    }
    if (id === 'notes') {
      open = 1; const [a, b] = views.notes;
      L = { ...L, sky: 0.26, lamps: all(1), cam: camAt(a, b, ease(ramp(t, 1.5, 6))), gain: 1.2 }; small.forEach((p, i) => { const q = ramp(t, 0.9 + i * 0.36, 1.15 + i * 0.36); p.visible = q > 0; p.scale.setScalar(mix(2.4, 1.35, out(q))); });
      [[-0.6, 0, -1.2, 0], [0.9, 0, -1.2, 0], [4.0, 0, -1.2, 0], [-0.1, Y.projects, -1.0, 0]].forEach((p, i) => put(i, p));
    }
    if (id === 'limit') {
      const [a, b] = views.limit, y = Y.about, q = ease(ramp(t, 3.6, 4.2)); L.cam = camAt(a, b, k); L.lamps = { about: 1 }; L.sky = 0.17; put(0, [-3.0 - q * 0.28, y, -1.35, -1.9]); people[0].userData.hand.position.set(mix(0.2, 0.12, q), 0.33 + q * 0.1, mix(0.1, 0.24, q)); people[0].userData.hand.rotation.set(q * 1.2, 0, 0); only(0, [bell(t, 5.6, 6.1) * 0.3, 1.6 * ease(ramp(t, 0.6, 1.1)) * (1 - ease(ramp(t, 2.9, 3.4))), 0]);
    }
    if (id === 'end') {
      open = 1 - ease(ramp(t, 0.2, 2.6)); const [a, b] = views.end;
      L = { ...L, sky: mix(0.3, 0.6, 1 - open), lamps: all(1), cam: camAt(a, b, ease(ramp(t, 0, 7))), gain: 1.15, keyPower: 1.9, black: ramp(t, end - 0.7, end - 0.05) }; people.forEach((p, i) => { put(i, [-2.6 + i * 0.8, -0.14, 3.2, 0]); p.position.y += bell(t, 3.6 + i * 0.16, 4.0 + i * 0.16) * 0.18; });
    }
    m.front[0].rotation.y = -2.25 * open; m.front[1].rotation.y = 2.25 * open;
    return L;
  }
  return { moving: [...things, ...m.hallDoors, m.cell, m.sign, ...m.chalk, ...m.front], place, LENGTH };
}

// The real pages. Each one comes off its wall, fills the picture, is used the way a visitor would use it,
// gets its note and goes back. The pictures and all positions come from pages/real/, made by pages.mjs.
import { LATE, NOTES, SCENES } from './lines.mjs';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ramp = (t, a, b) => clamp((t - a) / (b - a)), ease = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 3;
const slow = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), pop = (k) => (k >= 1 ? 1 : k <= 0 ? 0 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
const PAGE = { hall: 'index', home: 'home', about: 'about', projects: 'projects', feats: 'feats', resume: 'resume', terminal: 'terminal' }, ADDRESS = { hall: '', home: 'home', about: 'about', projects: 'projects', feats: 'feats', resume: 'resume', terminal: 'terminal' };
const S = 1.5, YELLOW = '#ffdf5e', INK = '#1d150d', DARK = '#12100d', UP = 0.8, DOWN = 0.6;
const kept = new Map(); let now = null;
const picture = async (file) => { if (!kept.has(file)) { const i = new Image(); i.src = `/pages/real/${file}`; kept.set(file, i.decode().then(() => i)); } return kept.get(file); };
const facts = {}; await Promise.all(Object.values(PAGE).map(async (p) => { facts[p] = await (await fetch(`/pages/real/${p}.json`)).json(); }));

/** The first screen, fading out at the bottom so that it runs into the picture of the whole page. */
const soft = (im) => { if (im.soft) return im.soft; const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), x = c.getContext('2d'), g = x.createLinearGradient(0, im.height * 0.55, 0, im.height); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, im.width, im.height); return (im.soft = c); };
/** A camera over the page: which point is at the top left (in the page's own pixels) and how close. */
const between = (a, b, k) => { const z = Math.exp(mix(Math.log(a.z), Math.log(b.z), k)), c = (v, d) => [v.x + 640 / v.z, v.y + 360 / v.z][d]; return { z, x: mix(c(a, 0), c(b, 0), k) - 640 / z, y: mix(c(a, 1), c(b, 1), k) - 360 / z }; };
function along(t, keys) { let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1]; return b ? between(a[2], b[2], (a[2].z === b[2].z ? glide : slow)(ramp(t, a[1], b[0]))) : a[2]; }
/** A hand on a wheel: quickly up to speed, then even, so that one can read along. */
const glide = (k) => { const a = 0.22, v = 1 / (1 - a); return k < a ? (v * k * k) / (2 * a) : k > 1 - a ? 1 - (v * (1 - k) ** 2) / (2 * a) : v * (k - a / 2); };
const V = (x, y, z = 1) => ({ x, y, z });
// ---- things drawn over a page
function outline(c, cam, r, k, label, side = 'top') {
  if (k <= 0) return; const s = S * cam.z, pad = 7, x = (r.x - cam.x) * s - pad, y = (r.y - cam.y) * s - pad, w = r.w * s + 2 * pad, h = r.h * s + 2 * pad, e = pop(k), g = (1 - e) * 26;
  c.save(); c.globalAlpha = clamp(k * 2); for (const [width, ink] of [[11, 'rgba(18,16,13,.85)'], [6, YELLOW]]) { c.lineWidth = width; c.strokeStyle = ink; c.beginPath(); c.roundRect(x - g, y - g, w + 2 * g, h + 2 * g, 10); c.stroke(); }
  if (label) tag(c, label, side === 'right' ? x + w + 14 : x - 3, side === 'top' ? y - 62 : side === 'right' ? y + h / 2 - 25 : y + h + 12, k); c.restore();
}
function tag(c, text, x, y, k = 1, { size = 32, font = 'Draft', back = YELLOW, ink = INK, pad = 16 } = {}) {
  if (k <= 0) return 0; c.save(); c.globalAlpha *= clamp(k * 1.6); c.font = `${size}px ${font}`; const w = c.measureText(text).width + pad * 2, h = size * 1.56; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 18; c.shadowOffsetY = 5; c.fillStyle = back; c.beginPath(); c.roundRect(x, y + (1 - out(clamp(k))) * 14, w, h, 7); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = ink; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(text, x + pad, y + h / 2 + 2 + (1 - out(clamp(k))) * 14); c.restore(); return w;
}
function key(c, x, y, down, k, size = 1) {
  if (k <= 0) return; c.save(); c.globalAlpha = clamp(k * 2); c.translate(x, y); c.scale(size, size); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 30; c.shadowOffsetY = 10; c.fillStyle = '#b9ad94'; c.beginPath(); c.roundRect(-92, -46, 184, 116, 20); c.fill(); c.shadowColor = 'transparent'; const d = down * 15; c.fillStyle = '#f6efdf'; c.beginPath(); c.roundRect(-92, -58 + d, 184, 106, 20); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(-78, -51 + d, 156, 82, 14); c.fill(); c.fillStyle = INK; c.font = '46px Draft'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Tab', 0, -9 + d); c.restore();
}
function mouse(c, x, y, press, k) { if (k <= 0) return; c.save(); c.globalAlpha = clamp(k * 3); c.translate(x, y); c.scale(1 - press * 0.14, 1 - press * 0.14); const p = new Path2D('M0 0V74L17.5 58.500 28.500 83.500 39.500 79 28.500 54.500 52.500 52.500Z'); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 16; c.shadowOffsetY = 7; c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = DARK; c.stroke(p); c.shadowColor = 'transparent'; c.fillStyle = '#fffdf6'; c.fill(p); c.restore(); }
function note(c, id, k, x, y, tilt = -0.03) {
  if (k <= 0) return; const [title, measured, limit, fix] = NOTES[id], w = 760, h = 330, e = out(k); c.save(); c.globalAlpha = clamp(k * 3); c.translate(x, y - (1 - e) * 60); c.rotate(tilt + (1 - e) * 0.16); c.scale(mix(1.5, 1, e), mix(1.5, 1, e)); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = mix(80, 26, e); c.shadowOffsetY = mix(50, 12, e); c.fillStyle = YELLOW; c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = 'transparent'; c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(-w / 2, -h / 2, w, 34);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = INK; c.font = '58px Draft'; c.fillText(title, -w / 2 + 40, -h / 2 + 104); [['measured', measured, INK], ['limit', limit, INK], ['fix', fix, '#8c1508']].forEach(([a, b, ink], i) => { c.fillStyle = ink; c.font = '500 31px Read'; c.fillText(a, -w / 2 + 42, -h / 2 + 172 + i * 50); c.font = '650 31px Read'; c.fillText(b, -w / 2 + 206, -h / 2 + 172 + i * 50); }); c.restore();
}
// ---- the seven visits. `cam` is where one looks, `over` is what is drawn on top, both at t seconds after the page left the wall.
const bell = (t, a, b) => Math.sin(Math.PI * ramp(t, a, b)), index = facts.index, feats = facts.feats.links, zoomed = facts.projects.zoomed, shot = facts.projects.shot, link = facts.about.links[0], input = facts.terminal.input;
const OPEN = 6.0, PRESS = (i) => 1.7 + i * 0.34, ROWS = []; feats.forEach((l, i) => { const r = ROWS.at(-1); if (r && Math.abs(r.y - l.y) < 200) r.list.push(i); else ROWS.push({ y: l.y, list: [i] }); });
const SHOWN = (i) => { const r = ROWS.findIndex((x) => x.list.includes(i)); return 2.2 + r * 1.35 + ROWS[r].list.indexOf(i) * 0.24; };
const VISITS = {
  hall: { note: [7.3, 1450, 850], cam: (t) => along(t, [[0, 1.3, V(0, 0)], [3.3, 3.8, V(0, 1500)], [5.9, 20, V(0, 3064)]]), swap: (t) => (t > OPEN ? { file: 'index-open.jpg', y: index.opened.y, k: ramp(t, OPEN, OPEN + 0.25) } : null),
    over(c, t, cam) { const c0 = 1 - ramp(t, OPEN - 0.45, OPEN - 0.2); if (c0 > 0) index.cards.forEach((r, i) => { c.save(); c.globalAlpha = c0; outline(c, cam, { x: r.x, y: r.y + 8, w: r.w, h: r.h - 16 }, ramp(t, 4.0 + i * 0.13, 4.3 + i * 0.13) * c0, null); c.restore(); });
      const k = ramp(t, 4.1, 4.4) * c0; key(c, 1700, 170, bell(t, 4.6, 4.85), k, 0.9); const st = index.stops; if (k > 0) { c.save(); c.globalAlpha = c0; tag(c, `Tab from “${st.at(-2).text.replace(/ .$/, '')}” …`, 1180, 262, ramp(t, 4.2, 4.5)); tag(c, `… lands on “${st.at(-1).text}”. Skipped all five.`, 1180, 324, ramp(t, 4.75, 5.05)); c.restore(); }
      const m = ease(ramp(t, 5.1, 5.85)); mouse(c, mix(1500, 480, m), mix(1000, 330, m), bell(t, 5.92, 6.12), ramp(t, 5.0, 5.2) * (1 - ramp(t, 9.2, 9.4))); tag(c, 'One click. Open.', 830, 460, ramp(t, 6.4, 6.7)); } },
  home: { note: [4.5, 1430, 800], cam: (t) => { const z = 1 + 0.16 * (bell(t, 2.7, 3.4) + bell(t, 3.5, 4.2)) ** 2; return V(640 - 640 / z, 360 - 360 / z, z); },
    over(c, t) { const m = facts.home.meta, a = m.indexOf('maximum'), n = Math.floor(ramp(t, 1.1, 2.3) * m.length), said = m.slice(0, n); if (t > 1) { c.save(); c.globalAlpha = ramp(t, 1, 1.2); c.fillStyle = 'rgba(10,12,11,.94)'; c.beginPath(); c.roundRect(60, 846 - 246, 1800, 92, 12); c.fill(); c.strokeStyle = '#3c4a42'; c.lineWidth = 2; c.stroke(); c.font = '500 25.500px Mono'; c.textBaseline = 'middle'; let x = 90; for (const [part, ink] of [[said.slice(0, a), '#c9d6cd'], [said.slice(a, -2), YELLOW], [n > a ? said.slice(Math.max(a, n - 2)) : '', '#c9d6cd']]) { if (n <= a && ink === YELLOW) continue; const q = ink === YELLOW ? m.slice(a, Math.min(n, m.length - 2)) : ink === '#c9d6cd' && n > a && part.length <= 2 ? (n >= m.length ? '">' : '') : part; c.fillStyle = ink; c.fillText(q, x, 647); x += c.measureText(q).width; } c.restore(); }
      for (const [a0, b0] of [[2.7, 3.4], [3.5, 4.2]]) { const k = bell(t, a0 - 0.1, b0); if (k > 0) for (const d of [-1, 1]) { c.save(); c.globalAlpha = 0.85 * Math.min(1, k * 2); c.fillStyle = 'rgba(255,253,246,.35)'; c.strokeStyle = '#fffdf6'; c.lineWidth = 5; c.beginPath(); c.arc(960 + d * (60 + 190 * bell(t, a0, b0)), 380 - d * (40 + 90 * bell(t, a0, b0)), 44, 0, 7); c.fill(); c.stroke(); c.restore(); } } } },
  about: { note: [6.7, 1420, 800], cam: (t) => along(t, [[0, 1.2, V(0, 0)], [3.1, 3.6, V(0, 1450)], [5.5, 5.7, V(0, 3000)], [6.7, 6.8, V(0, 0)], [7.5, 20, V(130, 0, 2.3)]]),
    over(c, t, cam) { outline(c, cam, link, ramp(t, 5.7, 6.0), null); const s = S * cam.z, x = (link.x - cam.x) * s; tag(c, 'you see', x, 400, ramp(t, 5.9, 6.2), { back: DARK, ink: '#fff3da' }); tag(c, 'cd about', x + 170, 400, ramp(t, 5.9, 6.2), { font: 'Mono', size: 32 }); tag(c, 'it answers to', x, 466, ramp(t, 6.3, 6.6), { back: DARK, ink: '#fff3da' }); tag(c, link.name, x + 246, 466, ramp(t, 6.3, 6.6), { font: 'Mono', size: 32 }); } },
  projects: { note: [7.7, 1440, 830], cam: (t) => along(t, [[0, 1.2, V(0, 0)], [4.1, 4.4, V(0, 2300)], [5.2, 20, V(150, 2480, 3.4)]]), near: (t) => ({ k: ramp(t, 4.0, 4.35), y: mix(0, 196, slow(ramp(t, 4.5, 5.9))) }),
    over(c, t) { const n = this.near(t), size = Math.round(100 * Math.exp(Math.log(4) * slow(ramp(t, 3.4, 4.3)))); tag(c, `zoom ${size}%`, 1620, 60, ramp(t, 3.3, 3.6), { size: 38 }); zoomed.slice(0, 2).forEach((z, i) => { const y = (z.words.y - shot.y - n.y) * 6, x = (z.card.x + z.card.w) * 6, k = ramp(t, 5.9 + i * 0.4, 6.25 + i * 0.4); outline(c, { x: 0, y: 0, z: 1 / S }, { x: x - 34, y: y - 2, w: 34, h: (z.words.bottom - z.words.y) * 6 }, k, null); tag(c, `“${z.title}”`, i ? x - 420 : x - 300, y - 84, k, { size: 36 }); }); } },
  feats: { note: [7.9, 1380, 800], cam: (t) => along(t, [[0, 1.1, V(0, 0)], ...ROWS.map((r, i) => [2.1 + i * 1.35, 2.1 + i * 1.35 + 0.65, V(0, Math.min(2500, r.y - 420))])]),
    over(c, t, cam) { let n = 0; feats.forEach((l, i) => { const k = ramp(t, SHOWN(i), SHOWN(i) + 0.25); if (k > 0) n++; outline(c, cam, l, k, null); }); tag(c, `“View Details” × ${n}`, 1450, 60, ramp(t, 2.1, 2.4), { size: 42 }); } },
  resume: { note: [5.2, 1420, 800], cam: () => V(0, 0), loop: true,
    over(c, t) { const w = tag(c, 'the visitor asks', 90, 306, ramp(t, 1.3, 1.6), { back: DARK, ink: '#fff3da' }); tag(c, 'prefers-reduced-motion: reduce', 90 + w, 306, ramp(t, 1.3, 1.6), { font: 'Mono', size: 32 }); const v = tag(c, 'still moving', 90, 374, ramp(t, 2.4, 2.7), { back: DARK, ink: '#fff3da' }); facts.resume.moving.reduce((x, m, i) => x + tag(c, m.name, 90 + v + x, 374, ramp(t, 2.6 + i * 0.35, 2.9 + i * 0.35), { font: 'Mono', size: 32 }) + 10, 0); } },
  terminal: { note: [6.5, 1430, 800], cam: () => V(0, 0),
    over(c, t, cam) { const n = Array.from({ length: 12 }, (_, i) => PRESS(i)).filter((a) => t >= a).length; outline(c, cam, { x: 46, y: 574, w: 1188, h: 36 }, ramp(t, 1.0, 1.3), null); key(c, 230, 330, n ? bell(t, PRESS(n - 1), PRESS(n - 1) + 0.2) : 0, ramp(t, 1.1, 1.4), 1.25); if (n) { c.save(); c.font = '110px Draft'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = DARK; c.strokeText(`× ${n}`, 385, 326); c.fillStyle = YELLOW; c.fillText(`× ${n}`, 385, 326); c.restore(); } tag(c, 'the focus is still here', 62, 786, ramp(t, 5.7, 6.0)); } },
};
const pressed = (t) => Array.from({ length: 12 }, (_, i) => PRESS(i)).filter((a) => t >= a).length;
/** What lies over the house at second T of the film, with its pictures loaded; nothing outside the visits. */
export async function overlay(T) {
  const s = SCENES.findLast((x) => T >= x.start), v = VISITS[s?.id], late = LATE[s?.id] ?? 0; if (!v || T < s.start + s.gag) return null;
  const id = s.id, page = PAGE[id], f = facts[page], t0 = s.start + s.gag, P = s.page;
  if (now !== id) { kept.clear(); now = id; }
  const files = v.loop ? [f.frames.findLastIndex((a) => ((T - t0) * 1000) % 3000 >= a)].map((i) => `resume-${String(Math.max(0, i)).padStart(2, '0')}.jpg`) : id === 'terminal' ? ['terminal.jpg', ...(pressed(T - t0) ? [`terminal-${pressed(T - t0)}.jpg`] : [])] : [`${page}-top.jpg`, ...f.tiles.map((x) => x.file), ...(id === 'hall' ? ['index-open.jpg'] : id === 'projects' ? ['projects-400.jpg'] : [])];
  const got = Object.fromEntries(await Promise.all(files.map(async (n) => [n, await picture(n)])));
  const lay = (c, t) => { const cam = v.cam(t), z = S * cam.z; c.fillStyle = page === 'index' ? '#faf8f3' : '#0e0f0f'; c.fillRect(0, 0, 1920, 1080); c.imageSmoothingQuality = 'high';
    if (!f.tiles) c.drawImage(got[files.at(-1)], 0, 0, 1920, 1080);
    else { for (const x of f.tiles) { const y = (x.y - cam.y) * z; if (y < 1080 && y + x.h * z > 0) c.drawImage(got[x.file], -cam.x * z, y, 1280 * z, x.h * z + 0.6); } if ((720 - cam.y) * z > 0) c.drawImage(cam.y > 0 ? soft(got[`${page}-top.jpg`]) : got[`${page}-top.jpg`], -cam.x * z, -cam.y * z, 1280 * z, 720 * z);
      const w = v.swap?.(t - late); if (w) { c.save(); c.globalAlpha = w.k; c.drawImage(got[w.file], 0, 0, 1920, 1080); c.restore(); } const n = v.near?.(t - late); if (n?.k > 0) { c.save(); c.globalAlpha = n.k; const im = got['projects-400.jpg']; c.drawImage(im, 0, n.y * 6, 1920, 1080, 0, 0, 1920, 1080); c.restore(); } }
    v.over(c, t - late, cam); tag(c, `keerthivasan.site/${ADDRESS[id]}`, 60, 980, ramp(t, 0.9, 1.2), { font: 'Mono', size: 30, back: '#0f1a14', ink: '#8fe3b0' }); };
  return { page, covers: T - t0 >= UP && T - t0 < P - DOWN - 0.02, draw(c, at, from) {
    const t = at - t0, k = t < UP ? slow(ramp(t, 0, UP)) : 1 - slow(ramp(t, P - DOWN, P)), n = v.note, slap = ramp(t - late, n[0], n[0] + 0.28);
    if (k >= 1 || !from) { lay(c, t); note(c, id, slap, n[1], n[2], id === 'feats' ? 0.03 : -0.03); return; }
    c.fillStyle = `rgba(0,0,0,${0.55 * k})`; c.fillRect(0, 0, 1920, 1080); const x = mix(from.x * 1920, 0, k), y = mix(from.y * 1080, 0, k), w = mix(from.w * 1920, 1920, k), h = mix(from.h * 1080, 1080, k);
    c.save(); c.shadowColor = `rgba(0,0,0,${0.7 * Math.sin(Math.PI * k)})`; c.shadowBlur = 70; c.shadowOffsetY = 30; c.fillStyle = '#000'; c.fillRect(x, y, w, h); c.restore();
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / 1920, h / 1080); if (t < UP) { lay(c, t); } else { c.globalAlpha = 1; lay(c, t); note(c, id, 1, n[1], n[2], id === 'feats' ? 0.03 : -0.03); } c.restore();
  } };
}

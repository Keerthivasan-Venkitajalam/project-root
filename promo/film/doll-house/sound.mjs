// node sound.mjs <out.wav>
// A waltz for a small house, and every noise in it, worked out from the same clock as the picture. No samples.
// The tempo is the metronome's: 90 beats a minute, so its ticks are part of the music before anybody sees it.
import { writeFileSync } from 'node:fs';
import { LATE, LENGTH, SCENES } from './lines.mjs';

const RATE = 48000, N = Math.round((LENGTH + 0.5) * RATE), TAU = Math.PI * 2, BEAT = 2 / 3;
const dry = [new Float32Array(N), new Float32Array(N)], wet = new Float32Array(N);
let seed = 7; const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
const S = Object.fromEntries(SCENES.map((s) => [s.id, s.start])), hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** Adds one sound: `wave(t)` for `long` seconds, somewhere between left (-1) and right (1), with a share for the room. */
function put(at, long, loud, wave, pan = 0, room = 0.25) {
  const a = Math.round(at * RATE), n = Math.min(Math.round(long * RATE), N - a), l = Math.cos(((pan + 1) * Math.PI) / 4) * loud, r = Math.sin(((pan + 1) * Math.PI) / 4) * loud;
  if (a < 0) return; for (let i = 0; i < n; i++) { const v = wave(i / RATE) * Math.min(1, i / 48, (n - i) / 480); dry[0][a + i] += v * l; dry[1][a + i] += v * r; wet[a + i] += v * loud * room; }
}
// ---- instruments
const bell = (at, m, loud = 0.1, pan = 0.15) => { const f = hz(m), e = Math.max(1.6, 5 - m / 24); put(at, 2.6, loud, (t) => Math.exp(-t * e) * Math.sin(TAU * f * t + 1.1 * Math.exp(-t * 9) * Math.sin(TAU * f * 4 * t)) + 0.22 * Math.exp(-t * 14) * Math.sin(TAU * f * 6.2 * t), pan, 0.55); };
const felt = (at, m, loud = 0.08, long = 1.6, pan = -0.15) => { const f = hz(m); put(at, long, loud, (t) => { let v = 0; for (let k = 1; k < 7; k++) v += (Math.sin(TAU * f * k * Math.sqrt(1 + 0.0004 * k * k) * t) * Math.exp(-t * (1.5 + k * 1.3))) / k ** 1.7; return v * (1 - Math.exp(-t * 260)); }, pan, 0.35); };
function pluck(at, m, loud = 0.2, pan = -0.05, dull = 0.5, stay = 0.994) { const p = Math.round(RATE / hz(m)), q = new Float32Array(p); let y = 0; for (let i = 0; i < p; i++) { y += 0.35 * (noise() - y); q[i] = y; } let i = 0; put(at, 1.3, loud, () => { const j = (i + 1) % p, v = q[i]; q[i] = stay * ((1 - dull) * q[i] + dull * q[j]); i = j; return v * 2.2; }, pan, 0.2); }
const reed = (at, m, long, loud = 0.05, pan = 0.3) => { const f = hz(m); let ph = 0; put(at, long + 0.12, loud, (t) => { ph += (TAU * f * (1 + 0.004 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 2))) / RATE; const e = Math.min(1, t * 14) * Math.min(1, (long + 0.1 - t) * 12); return e * (Math.sin(ph) + 0.42 * Math.sin(3 * ph) + 0.16 * Math.sin(5 * ph) + 0.03 * noise()); }, pan, 0.4); };
// ---- the waltz: bars of three beats, two seconds each
const CH = { F: [41, 57, 60, 65], Dm: [38, 57, 62, 65], Bb: [34, 58, 62, 65], C: [36, 58, 60, 64], Am: [45, 57, 60, 64], Gm: [43, 58, 62, 67], A: [45, 57, 61, 64] };
const A = { bars: ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Gm', 'F'], tune: [[[0, 69], [1, 72], [2, 77]], [[0, 76], [1.5, 74], [2, 72]], [[0, 74], [1, 70], [2, 74]], [[0, 72], [2, 67]], [[0, 69], [1, 72], [2, 77]], [[0, 79], [1, 76], [2, 72]], [[0, 74], [1, 72], [1.5, 70], [2, 67]], [[0, 65]]] };
const B = { bars: ['Dm', 'Gm', 'A', 'Dm', 'Bb', 'F', 'A', 'Dm'], tune: [[[0, 74], [1, 77], [2, 74]], [[0, 79], [1, 77], [2, 74]], [[0, 73], [1, 76], [2, 79]], [[0, 77], [2, 74]], [[0, 74], [1, 70], [2, 74]], [[0, 72], [1, 69], [2, 72]], [[0, 73], [1, 76], [1.5, 73], [2, 69]], [[0, 74]]] };
/** Plays bars from `from` until `to`. Which instruments play is up to the scene. */
function waltz(T, from, to, { bass = 0.2, chords = 0.05, lead = 'bell', loud = 0.085, up = 0, shift = 0 }) {
  for (let bar = Math.ceil(from / 2 - 0.001); bar * 2 < to - 0.2; bar++) {
    const at = bar * 2, i = (bar + shift) % 8, c = CH[T.bars[i]];
    if (bass) pluck(at, c[0] < 38 ? c[0] + 12 : c[0], bass);
    if (chords) for (const b of [1, 2]) if (at + b * BEAT < to) for (const n of c.slice(1)) felt(at + b * BEAT, n, chords, 0.7);
    for (const [b, n] of T.tune[i]) { const t = at + b * BEAT; if (t >= to - 0.15 || !lead) continue; if (lead === 'bell') bell(t, n + 12 + up, loud); else if (lead === 'reed') reed(t, n + up, b === 0 && T.tune[i].length === 1 ? 1.6 : 0.52, loud * 0.62); else if (lead === 'pluck') pluck(t, n + up, loud * 2.6, 0.25, 0.42, 0.996); else felt(t, n + up, loud * 1.35, 1.8, 0.1); }
  }
}
const P = Object.fromEntries(SCENES.map((x) => [x.id, x.start + (x.gag ?? 0)])), beat = (t) => Math.round(t / BEAT) * BEAT, bar = (t) => Math.ceil(t / 2 - 0.001);
/** A tune for one room. When the real page fills the picture, a second voice joins in the same place of the tune. */
const room = (T, id, next, how, second) => { const from = S[id] + 0.6, to = S[next] - 0.3; waltz(T, from, to, how); if (second) waltz(T, P[id], to, { bass: 0, chords: 0, shift: bar(P[id]) - bar(from), ...second }); };
// Evening: only the tune, far apart. Then everybody joins.
waltz(A, 0, S.four - 0.1, { bass: 0, chords: 0, loud: 0.07 }); for (const [t, n] of [[2, 41], [4, 38], [6, 34], [8, 36]]) felt(t, n + 12, 0.07, 2.6);
waltz(A, S.four + 0.6, S.hall - 0.6, { lead: 'reed', loud: 0.1 });
room(B, 'hall', 'home', { lead: 'pluck', chords: 0.035 }, { lead: 'bell', loud: 0.05 });
room(A, 'home', 'about', { bass: 0, chords: 0.03, lead: 'bell', loud: 0.07 }, { lead: 'felt', bass: 0.15, loud: 0.05 });
room(B, 'about', 'projects', { lead: 'reed', chords: 0.035 }, { lead: 'pluck', loud: 0.06 });
room(A, 'projects', 'feats', { lead: 'pluck', chords: 0.045 }, { lead: 'reed', loud: 0.075 });
room(B, 'feats', 'resume', { lead: 'felt', chords: 0.03, loud: 0.075 }, { lead: 'bell', loud: 0.05 });
// Then the music goes and the ticking stays. It was the ticking all along.
waltz(A, S.notes + 0.2, S.limit - 0.2, { chords: 0.055, bass: 0.23 }); waltz(A, S.notes + 4, S.limit - 0.2, { lead: 'reed', chords: 0, bass: 0, shift: bar(S.notes + 4) - bar(S.notes + 0.2), loud: 0.07 });
[41, 45, 48, 50, 48].forEach((n, i) => pluck(beat(S.limit + 0.8) + i * 2 * BEAT, n, 0.2));
const LAST = beat(S.end + 5.5); waltz(A, S.end + 0.6, LAST - 0.1, { chords: 0.05, loud: 0.09 });
for (const [i, n] of [41, 53, 57, 60, 65, 69, 72, 77].entries()) { felt(LAST + i * 0.055, n, 0.075, 3.2); if (n > 64) bell(LAST + i * 0.055, n + 12, 0.055); }

// ---- noises
const wood = (at, loud = 0.12, f = 300, pan = 0) => put(at, 0.14, loud, (t) => Math.exp(-t * 48) * Math.sin(TAU * f * t * (1 + 0.5 * Math.exp(-t * 90))) + 0.4 * noise() * Math.exp(-t * 240), pan, 0.3);
const thud = (at, loud = 0.35, pan = 0, f = 92) => put(at, 0.32, loud, (t) => Math.exp(-t * 17) * Math.sin(TAU * f * t * (1 + 0.8 * Math.exp(-t * 50))) + 0.35 * noise() * Math.exp(-t * 85), pan, 0.35);
const lamp = (at, pan = 0, loud = 0.12) => { put(at, 0.03, loud, (t) => noise() * Math.exp(-t * 420) + Math.sin(TAU * 2300 * t) * Math.exp(-t * 360), pan, 0.3); put(at + 0.035, 0.03, loud * 0.6, (t) => noise() * Math.exp(-t * 500), pan, 0.3); };
const click = (at, pan = 0) => { put(at, 0.03, 0.3, (t) => noise() * Math.exp(-t * 330) + 0.7 * Math.sin(TAU * 1500 * t) * Math.exp(-t * 240), pan, 0.15); put(at + 0.085, 0.03, 0.2, (t) => noise() * Math.exp(-t * 380) + 0.7 * Math.sin(TAU * 1900 * t) * Math.exp(-t * 300), pan, 0.15); };
const creak = (at, long, loud = 0.035, f0 = 210, f1 = 330, pan = 0) => { let ph = 0, y = 0; put(at, long, loud, (t) => { const k = t / long, f = f0 + (f1 - f0) * k + 22 * Math.sin(t * 31) + 9 * Math.sin(t * 77); ph += f / RATE; const slip = ph % 1 < 0.13 ? 1 : -0.13; y += 0.28 * (slip * (0.6 + 0.4 * Math.sin(t * 19)) - y); return y * 2.4 * Math.sin(Math.PI * k) ** 0.6; }, pan, 0.5); };
const swish = (at, long = 0.3, loud = 0.1, pan = 0) => { let a = 0, b = 0; put(at, long, loud, (t) => { const k = t / long, g = 0.1 + 0.4 * k; const x = noise(); a += g * (x - a); b += 0.04 * (a - b); return (a - b) * Math.sin(Math.PI * k) ** 1.4 * 1.8; }, pan, 0.3); };
const slap = (at, pan = 0) => { swish(at, 0.3, 0.16, pan); wood(at + 0.29, 0.2, 170, pan); put(at + 0.29, 0.06, 0.16, (t) => noise() * Math.exp(-t * 95), pan, 0.25); };
const jingle = (at, pan = 0.3) => { for (const [i, f] of [3150, 4210, 2690, 5030, 3620].entries()) put(at + i * 0.045 + 0.02 * noise(), 0.3, 0.035, (t) => Math.exp(-t * 19) * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.47 * t)), pan, 0.5); wood(at, 0.1, 420, pan); };
const steps = (from, to, every, pan, f = 300, loud = 0.09) => { const n = Math.max(1, Math.round((to - from) / every)); for (let i = 1; i <= n; i++) wood(from + (i * (to - from)) / n, loud, f * (i % 2 ? 1 : 1.1), pan); };
const blip = (at, f, pan = 0) => put(at, 0.13, 0.05, (t) => Math.sin(TAU * f * t) * Math.exp(-t * 18), pan, 0.4);

for (let i = 0; i < 7; i++) lamp(0.5 + i * 0.38, [0.3, -0.1, -0.1, 0.5, 0.2, 0.5, 0.2][i], 0.07);
swish(4.5, 2.1, 0.05, 0.3); click(7.0, 0.15); creak(7.15, 0.9, 0.035, 240, 330, 0.15);
{ const t = S.four; for (let i = 0; i < 4; i++) { steps(t, t + 0.9 + i * 0.35, 0.3, -0.5 + i * 0.25, 260 + i * 30, 0.08); bell(t + [3, 4, 5.1, 6][i], [81, 84, 88, 93][i], 0.06, -0.4 + i * 0.27); } creak(t + 7.6, 2.8, 0.05, 120, 210, -0.3); creak(t + 7.7, 2.7, 0.04, 140, 240, 0.4); thud(t + 10.6, 0.25); }
{ const t = S.hall; lamp(t + 0.1); for (let i = 0; i < 5; i++) { const p = -0.55 + i * 0.25; steps(t + (i ? 0.5 + i * 0.86 + 0.14 : 0), t + 1.0 + i * 0.86, 0.28, p); thud(t + 1.3 + i * 0.86, 0.3, p, 130); } swish(t + 5.2, 1.1, 0.07); click(t + 6.42); creak(t + 6.6, 0.8, 0.03, 260, 380); bell(t + 6.9, 84, 0.07); bell(t + 7.02, 88, 0.06); }
{ const t = S.home; swish(t, 0.9, 0.06); lamp(t + 0.35, 0.3); steps(t + 0.9, t + 1.9, 0.33, 0.4); for (const a of [2.6, 3.4, 4.2]) { jingle(t + a + 0.2); wood(t + a + 0.42, 0.14, 240, 0.4); } }
{ const t = S.about; swish(t, 0.9, 0.06); lamp(t + 0.35, -0.4); steps(t + 0.4, t + 1.9, 0.36, -0.4); for (const a of [2.9, 4.2]) [330, 392, 294].forEach((f, i) => blip(t + a + i * 0.12, f, -0.3)); creak(t + 5.7, 0.6, 0.03, 420, 620, -0.1); wood(t + 6.4, 0.12, 500, -0.1); }
{ const t = S.projects; swish(t, 0.9, 0.06); lamp(t + 0.35, -0.4); steps(t + 0.4, t + 1.8, 0.36, -0.2); creak(t + 2.0, 2.0, 0.045, 160, 420, -0.4); [3.55, 3.77, 3.99].forEach((a, i) => { put(t + a, 0.05, 0.13, (x) => noise() * Math.exp(-x * 160), -0.2, 0.2); wood(t + a + [0.57, 0.42, 0.24][i], 0.15, 520 + i * 90, -0.15); }); }
{ const t = S.feats; swish(t, 0.9, 0.06); lamp(t + 0.35, 0.4); steps(t + 0.4, t + 1.5, 0.25, 0.2); steps(t + 2.5, t + 3.4, 0.25, 0.5); steps(t + 3.9, t + 4.6, 0.25, 0.4); steps(t + 5.0, t + 5.4, 0.25, 0.45); [2.0, 3.5, 4.7, 5.5].forEach((a) => bell(t + a, 79, 0.035, 0.4)); }
{ const t = S.resume; swish(t, 0.9, 0.06); lamp(t + 0.35, -0.3); }
for (let k = 0; k * BEAT < LENGTH; k++) { const t = k * BEAT; if (t < S.resume + 0.2 || t > S.terminal - 0.1) continue; const e = Math.min(1, 0.45 + (t - S.resume) / 3); put(t, 0.08, 0.34 * e, (x) => Math.exp(-x * 75) * Math.sin(TAU * (k % 2 ? 1180 : 960) * x) + 0.35 * noise() * Math.exp(-x * 420), -0.25, 0.4); }
{ const t = S.terminal; swish(t, 0.9, 0.06); lamp(t + 0.35, 0.4); steps(t + 0.4, t + 1.3, 0.36, 0.4); let a = 1.7; for (let i = 0; i < 12; i++) { put(t + a, 0.04, 0.2, (x) => noise() * Math.exp(-x * 210) + 0.5 * Math.sin(TAU * 240 * x) * Math.exp(-x * 120), 0.4, 0.15); thud(t + a + 0.16, 0.34 + i * 0.012, 0.45, 104); put(t + a + 0.22, 0.1, 0.05, (x) => noise() * Math.exp(-x * 26), 0.2, 0.3); a += 0.72 + (0.36 - 0.72) * (i / 11); }
  steps(t + 7.9, t + 8.8, 0.36, 0.4); for (const m of [38, 45]) { const f = hz(m); put(t + 0.3, 19, 0.03, (x) => Math.min(1, x / 2, (19 - x) / 1.6) * (Math.sin(TAU * f * x) + 0.35 * Math.sin(TAU * f * 2.003 * x) + 0.12 * Math.sin(TAU * f * 3 * x)) * (0.85 + 0.15 * Math.sin(x * 1.7)), 0, 0.3); } bell(t + 10.6, 74, 0.05); bell(t + 11.2, 73, 0.05); }
{ const t = S.notes; for (let i = 0; i < 7; i++) { wood(t + 1.13 + i * 0.36, 0.17, 210 + i * 12, [-0.1, 0.4, -0.3, 0, 0.4, -0.1, 0.2][i]); bell(t + 1.15 + i * 0.36, [77, 79, 81, 82, 84, 86, 89][i], 0.045); } }
{ const t = S.limit; lamp(t + 0.05, -0.3); swish(t + 0.6, 0.4, 0.05, -0.3); creak(t + 3.6, 0.5, 0.025, 500, 700, -0.4); wood(t + 4.2, 0.12, 620, -0.4); bell(t + 5.2, 89, 0.07); }
{ const t = S.end; creak(t + 0.2, 2.3, 0.045, 200, 110); thud(t + 2.55, 0.42); for (let i = 0; i < 4; i++) wood(t + 4.0 + i * 0.16, 0.13, 260 + i * 40, -0.3 + i * 0.2); }

// ---- the real pages: off the wall, read, marked, noted, back on the wall. The times are those of overlay.mjs.
const pop = (at, pan = 0, f = 640) => { put(at, 0.09, 0.1, (t) => Math.sin(TAU * f * t * (1 + 1.2 * Math.exp(-t * 60))) * Math.exp(-t * 42), pan, 0.25); };
const tap = (at, loud = 0.2) => { put(at, 0.05, loud, (x) => noise() * Math.exp(-x * 210) + 0.5 * Math.sin(TAU * 240 * x) * Math.exp(-x * 120), 0.2, 0.15); };
const paper = (from, to) => { swish(from, to - from, 0.045); for (let t = from + 0.2; t < to - 0.15; t += 0.13) wood(t, 0.022, 900, 0.3); };
const NOTE = { hall: 7.3, home: 4.5, about: 6.7, projects: 7.7, feats: 7.9, resume: 5.2, terminal: 6.5 };
for (const [id, at] of Object.entries(NOTE)) { const s = SCENES.find((x) => x.id === id), t = P[id]; swish(t, 0.85, 0.13); thud(t + 0.72, 0.16, 0, 120); slap(t + at + (LATE[id] ?? 0) - 0.12, 0.35); swish(t + s.page - 0.62, 0.6, 0.11); thud(t + s.page - 0.04, 0.16, 0, 150); }
{ const t = P.hall + LATE.hall; paper(P.hall + 1.3, P.hall + 3.3); paper(P.hall + 3.8, P.hall + 5.9); for (let i = 0; i < 5; i++) pop(t + 4 + i * 0.13, -0.2, 560 + i * 60); tap(t + 4.65, 0.3); pop(t + 4.8, 0.3, 420); click(t + 5.95, -0.1); swish(t + 6.0, 0.35, 0.09); bell(t + 6.25, 84, 0.06); bell(t + 6.37, 88, 0.05); }
{ const t = P.home; for (let i = 0; i < 16; i++) tap(t + 1.15 + i * 0.072, 0.07); for (const a of [2.7, 3.5]) { swish(t + a, 0.3, 0.07); jingle(t + a + 0.36, 0.1); wood(t + a + 0.4, 0.15, 240); } }
{ const t = P.about + LATE.about; paper(P.about + 1.2, P.about + 3.1); paper(P.about + 3.6, P.about + 5.5); swish(t + 4.0, 0.9, 0.09); pop(t + 5.75, -0.2); pop(t + 5.95, -0.2, 520); pop(t + 6.35, -0.2, 390); }
{ const t = P.projects + LATE.projects; paper(P.projects + 1.2, P.projects + 4.1); for (let i = 0; i < 4; i++) pop(t + 3.45 + i * 0.2, 0.3, 480 * 1.25 ** i); paper(t + 4.5, t + 5.9); pop(t + 5.95, -0.1, 420); pop(t + 6.35, 0.2, 370); }
{ const t = P.feats; const rows = [3, 3, 3, 2]; rows.forEach((n, r) => { paper(t + (r ? 1.4 + r * 1.35 : 1.1), t + 2.1 + r * 1.35); for (let i = 0; i < n; i++) bell(t + 2.2 + r * 1.35 + i * 0.24, 79, 0.045, -0.3 + i * 0.3); }); }
{ const t = P.resume; pop(t + 1.35); [2.4, 2.65, 3.0, 3.35].forEach((a) => pop(t + a, -0.2, 380)); }
{ const t = P.terminal; pop(t + 1.05); for (let i = 0; i < 12; i++) { tap(t + 1.72 + i * 0.34, 0.26); thud(t + 1.8 + i * 0.34, 0.14 + i * 0.012, 0, 104); } pop(t + 5.75, -0.2, 380); }

// ---- the room they are all in: eight echoes that feed each other
const D = [1427, 1777, 2131, 2503, 2969, 3301, 3697, 4099].map((n) => new Float32Array(n)), at8 = D.map(() => 0), low = D.map(() => 0);
const L = new Float32Array(N), R = new Float32Array(N);
for (let i = 0; i < N; i++) { const o = D.map((d, k) => d[at8[k]]); let sum = 0; for (const v of o) sum += v; sum *= 0.25; for (let k = 0; k < 8; k++) { low[k] += 0.42 * (o[k] - sum - low[k]); D[k][at8[k]] = wet[i] * 0.5 + low[k] * 0.86; at8[k] = (at8[k] + 1) % D[k].length; } L[i] = dry[0][i] + (o[0] - o[2] + o[4] - o[6]) * 0.42; R[i] = dry[1][i] + (o[1] - o[3] + o[5] - o[7]) * 0.42; }
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = 1.6 / peak, end = (i) => Math.min(1, (N - i) / (0.8 * RATE)), pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (const [c, x] of [[0, L], [1, R]]) pcm.writeInt16LE(Math.round(Math.tanh(x[i] * g) * 0.9 * end(i) * 32767), 44 + i * 4 + c * 2);
writeFileSync(process.argv[2], pcm); console.log('peak before', peak.toFixed(2));

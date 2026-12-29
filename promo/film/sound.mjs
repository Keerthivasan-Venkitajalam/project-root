// node sound.mjs <out.wav>
// The music of the lab, and every noise in it, worked out from the same clock as the picture. No samples.
// 96 beats a minute, four chords. Every reviewer has an instrument: Aesthetic glass, Flow a plucked string, Accessibility a low reed, Persona a felt piano.
// Alone they play their own line. When two disagree they are a semitone apart until one gives in. At the list all four play at once, and it fits.
import { writeFileSync } from 'node:fs';
import { LENGTH, SCENES } from './lines.mjs';
import { STOPCOUNT, pressAt, RINGTIME } from './times.mjs';

const RATE = 48000, N = Math.round((LENGTH + 0.5) * RATE), TAU = Math.PI * 2, BEAT = 0.625, BAR = 2.5;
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
// ---- a pad: slow, wide, under everything
const pad = (at, notes, long, loud = 0.02) => { for (const [i, m] of notes.entries()) for (const d of [-0.07, 0.07]) { const f = hz(m + d); put(at, long + 0.8, loud, (t) => { const e = Math.min(1, t / 0.9) * Math.min(1, (long + 0.8 - t) / 0.8); return e * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * 2 * f * t + 0.6 * Math.sin(t * 1.3)) + 0.1 * Math.sin(TAU * 3 * f * t)); }, d * 9 * (i % 2 ? 1 : -1), 0.5); } };
const sub = (at, m, long, loud = 0.15) => { const f = hz(m); put(at, long, loud, (t) => Math.min(1, t * 30) * Math.exp(-t * 0.9) * (Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * 2 * f * t)), 0, 0.08); };
// ---- four chords, a bar each: D minor, B flat, F, C
const CH = [{ b: 38, n: [57, 62, 65, 69] }, { b: 34, n: [58, 62, 65, 69] }, { b: 41, n: [57, 60, 65, 67] }, { b: 36, n: [55, 60, 64, 67] }];
const bars = (id, from = 0, to = 99) => { const s = SCENES.find((x) => x.id === id); return Array.from({ length: s.bars }, (_, i) => [s.start + i * BAR, CH[i % 4], i]).filter(([, , i]) => i >= from && i < to); };
const LINE = {
  aesthetic: (t, c, i, v = 1) => [0, 2, 1, 3, 2, 1, 3, 2].forEach((k, j) => bell(t + j * BEAT * 0.5, c.n[k] + 12 + (j === 4 ? 12 : 0), 0.055 * v * (j % 4 ? 0.7 : 1), -0.35 + j * 0.1)),
  flow: (t, c, i, v = 1) => [0, 0.75, 1.5, 2, 2.75, 3.5].forEach((b, j) => pluck(t + b * BEAT, [c.b + 12, c.n[0], c.n[2], c.b + 24, c.n[1], c.n[3]][j], 0.17 * v, 0.35, 0.45, 0.996)),
  access: (t, c, i, v = 1) => { const m = [[62, 65], [62, 58], [60, 57], [55, 60]][i % 4]; reed(t, m[0], 1.15, 0.05 * v, -0.3); reed(t + 2 * BEAT, m[1], 1.05, 0.045 * v, -0.3); },
  persona: (t, c, i, v = 1) => { const m = [[74, 77, 76, 72], [74, 70, 72, 74], [72, 69, 72, 77], [76, 74, 72, 67]][i % 4]; m.forEach((n, j) => felt(t + j * BEAT, n, 0.075 * v, 1.9, 0.12)); felt(t, c.b + 12, 0.06 * v, 2.4, -0.2); },
};
const beds = (id, loud = 0.016, low = 0.13, from = 0, to = 99) => { for (const [t, c] of bars(id, from, to)) { pad(t, c.n.slice(0, 3), BAR, loud); if (low) sub(t, c.b < 36 ? c.b + 12 : c.b, 2.4, low); } };
beds('page', 0.018, 0.1); for (const [t, c, i] of bars('page')) if (i) LINE.persona(t, c, i, 0.5);
beds('layers'); bars('layers').forEach(([t, c, i]) => { if (i >= 1) LINE.aesthetic(t, c, i, 0.75); if (i >= 2) LINE.flow(t, c, i, 0.7); if (i >= 3) LINE.access(t, c, i, 0.8); });
beds('aesthetic', 0.012, 0.1); for (const [t, c, i] of bars('aesthetic')) LINE.aesthetic(t, c, i);
beds('flow', 0.012, 0); for (const [t, c, i] of bars('flow')) LINE.flow(t, c, i, 1.15);
beds('access', 0.02, 0.07, 0, 5); for (const [t, c, i] of bars('access', 0, 5)) LINE.access(t, c, i, 1.15); for (const [t] of bars('access', 5)) sub(t, 38, 2.4, 0.13); for (const [t, c, i] of bars('access', 7)) LINE.access(t, c, i, 0.8);
beds('persona', 0.012, 0.1); for (const [t, c, i] of bars('persona')) LINE.persona(t, c, i);
// The disagreement: the reed holds a note, the piano sits a semitone above it. After the eighth ring the reed moves up.
for (const [t, , i] of bars('compare', 0, 6)) { reed(t + 0.05, 62, 1.9, 0.05, -0.35); felt(t + BEAT, 75, 0.075, 1.4, 0.35); felt(t + 2 * BEAT, 75, 0.06, 1.4, 0.35); sub(t, i % 2 ? 34 + 12 : 38, 2.3, 0.1); }
beds('compare', 0.02, 0.13, 6); for (const [t, c, i] of bars('compare', 6)) { LINE.access(t, c, i); LINE.persona(t, c, i, 0.8); }
beds('pages', 0.024, 0.15); for (const [t, c, i] of bars('pages')) { LINE.flow(t, c, i, 0.8); LINE.persona(t, c, i, 0.7); }
beds('list', 0.018, 0.16); for (const [t, c, i] of bars('list')) for (const k in LINE) LINE[k](t, c, i, k === 'access' ? 0.85 : 0.8);
beds('end', 0.016, 0.1, 0, 2); for (const [t, c, i] of bars('end', 0, 2)) { LINE.persona(t, c, i, 0.6); LINE.aesthetic(t, c, i, 0.5); }
{ const t = S.end + 5; pad(t, [50, 57, 62, 65, 69], 6.2, 0.017); sub(t, 38, 5, 0.18); [62, 65, 69, 74].forEach((n, i) => { felt(t + 0.15 * i, n, 0.07, 3.5); bell(t + 0.8 + i * 0.16, n + 12, 0.05, -0.4 + i * 0.27); }); }

// ---- noises
const air = (at, long, loud = 0.09, pan = 0, g0 = 0.05, g1 = 0.4) => { let x = 0, y = 0; put(at, long, loud * 0.5, (t) => { const k = t / long; x += (g0 + (g1 - g0) * k) * (noise() - x); y += 0.03 * (x - y); return (x - y) * Math.sin(Math.PI * k) ** 1.5 * 1.9; }, pan, 0.4); };
const clack = (at, loud = 0.16, pan = 0, f = 900) => put(at, 0.12, loud, (t) => 0.6 * noise() * Math.exp(-t * 260) + Math.sin(TAU * f * t) * Math.exp(-t * 75) + 0.4 * Math.sin(TAU * f * 2.71 * t) * Math.exp(-t * 110), pan, 0.45);
const motor = (at, long, loud = 0.03, f0 = 90, f1 = 140, pan = 0) => { let p = 0; put(at, long, loud, (t) => { const k = t / long; p += (f0 + (f1 - f0) * Math.sin(Math.PI * k)) / RATE; return Math.sin(Math.PI * k) ** 0.5 * (Math.sin(TAU * p) + 0.5 * Math.sin(TAU * p * 3) + 0.25 * Math.sin(TAU * p * 7.02) + 0.12 * noise()); }, pan, 0.4); };
const boom = (at, loud = 0.3) => put(at, 1.6, loud, (t) => Math.exp(-t * 3.4) * Math.sin(TAU * 48 * t * (1 + 0.5 * Math.exp(-t * 18))), 0, 0.5);
const tick = (at, loud = 0.1, f = 2100, pan = 0) => put(at, 0.03, loud, (t) => noise() * Math.exp(-t * 420) + 0.7 * Math.sin(TAU * f * t) * Math.exp(-t * 260), pan, 0.2);
boom(0.5, 0.26); clack(0.4, 0.12, -0.3, 420); air(3.6, 4.6, 0.09, 0);
[1.3, 2.55, 3.8, 5.05].forEach((a, i) => { air(S.layers + a, 1.0, 0.13, -0.3 + i * 0.2); clack(S.layers + a + 1.0, 0.12, -0.3 + i * 0.2, 640 + i * 130); }); air(S.layers + 10.8, 1.5, 0.15); boom(S.layers + 12.3, 0.2);
motor(S.aesthetic + 0.7, 5.9, 0.028); motor(S.aesthetic + 6.6, 1.8, 0.04, 120, 230); clack(S.aesthetic + 8.4, 0.18, 0.3, 700); for (let i = 0; i < 40; i++) tick(S.aesthetic + 0.8 + i * 0.14, 0.025, 3000, 0.2); bell(S.aesthetic + 9.5, 93, 0.05, 0.3); bell(S.aesthetic + 10, 92, 0.05, 0.3);
for (let i = 0; i < 97; i++) pluck(S.flow + 1 + (i / 97) * 4, [62, 65, 69, 72, 74, 77, 81][(i * 5) % 7], 0.022, -0.5 + i / 97, 0.4, 0.99);
air(S.flow + 8, 1.9, 0.12, 0.2); clack(S.flow + 9.95, 0.16, 0.3, 1100); air(S.flow + 12.8, 1.6, 0.12, 0.2); clack(S.flow + 14.4, 0.16, 0.3, 1000);
motor(S.access + 0.3, 1.5, 0.045, 70, 120); clack(S.access + 1.7, 0.2, 0.2, 380); put(S.access + 1.5, 9, 0.022, (t) => Math.min(1, t, (9 - t) / 2) * (Math.sin(TAU * 100 * t) + 0.6 * Math.sin(TAU * 200 * t) + 0.25 * noise()), 0, 0.2); motor(S.access + 4.6, 2, 0.05, 80, 160);
[9.7, 11.4].forEach((a) => reed(S.access + a, 69, 0.3, 0.05, 0.2)); boom(S.access + 13.3, 0.32); [16.2, 18.6].forEach((a) => clack(S.access + a, 0.16, 0.2, 520));
for (let i = 1; i <= STOPCOUNT; i++) { const t = S.persona + pressAt(i); tick(t, i <= 11 ? 0.16 : 0.07, 1500 + (i % 5) * 160, -0.2 + 0.4 * (i % 2)); if (i === 11) { bell(t, 81, 0.09); bell(t + 0.12, 86, 0.08); } } bell(S.persona + 9.6, 86, 0.06); bell(S.persona + 9.75, 89, 0.06);
air(S.persona + 13.4, 0.9, 0.1, 0.2, 0.3, 0.1); clack(S.persona + 14.3, 0.14, 0.3, 480); air(S.persona + 21.8, 2.2, 0.08, 0, 0.1, 0.6);
for (let i = 0; i < 8; i++) { tick(S.compare + 1.2 + i * 0.16, 0.12, 700, 0.3); bell(S.compare + RINGTIME[i], [74, 76, 77, 79, 81, 82, 84, 86][i], 0.075, 0.3); tick(S.compare + RINGTIME[i], 0.12, 1900, 0.3); } boom(S.compare + 15, 0.22); air(S.compare + 14.6, 2.2, 0.09);
for (let i = 0; i < 8; i++) clack(S.pages + 1.9 + i * 0.32, 0.13, (i % 2 ? 1 : -1) * (0.2 + i * 0.09), 360 + i * 20); for (let i = 0; i < 33; i++) tick(S.pages + 3.4 + i * 0.1, 0.05, 2300);
air(S.list + 1.3, 1.7, 0.13); [1.6, 3.5, 4, 4.5, 6.5, 6.95, 7.4, 7.85, 8.3].forEach((a) => tick(S.list + a, 0.13, 1300, -0.35)); air(S.list + 13.5, 1.5, 0.13); boom(S.list + 14.9, 0.22);

// ---- the room they are all in: eight echoes that feed each other
const D = [1427, 1777, 2131, 2503, 2969, 3301, 3697, 4099].map((n) => new Float32Array(n)), at8 = D.map(() => 0), low = D.map(() => 0);
const L = new Float32Array(N), R = new Float32Array(N);
for (let i = 0; i < N; i++) { const o = D.map((d, k) => d[at8[k]]); let sum = 0; for (const v of o) sum += v; sum *= 0.25; for (let k = 0; k < 8; k++) { low[k] += 0.42 * (o[k] - sum - low[k]); D[k][at8[k]] = wet[i] * 0.5 + low[k] * 0.86; at8[k] = (at8[k] + 1) % D[k].length; } L[i] = dry[0][i] + (o[0] - o[2] + o[4] - o[6]) * 0.42; R[i] = dry[1][i] + (o[1] - o[3] + o[5] - o[7]) * 0.42; }
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = 1.6 / peak, end = (i) => Math.min(1, (N - i) / (0.8 * RATE)), pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (const [c, x] of [[0, L], [1, R]]) pcm.writeInt16LE(Math.round(Math.tanh(x[i] * g) * 0.9 * end(i) * 32767), 44 + i * 4 + c * 2);
writeFileSync(process.argv[2], pcm); console.log('peak before', peak.toFixed(2));

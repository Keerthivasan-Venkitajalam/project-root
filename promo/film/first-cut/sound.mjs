// Every noise, worked out from the same list of moments as the picture: pencil, tape, keys, and a slow low chord. No samples.
//   node sound.mjs <out.wav>
import { writeFileSync } from 'node:fs';
import { END, in_, STROKES, T } from './lines.mjs';

const RATE = 44100;
const N = Math.round(END * RATE);
const out = new Float32Array(N);
let seed = 23;
const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
function put(from, long, loud, wave) {
  const a = Math.max(0, Math.round(from * RATE));
  const n = Math.min(Math.round(long * RATE), N - a);
  for (let i = 0; i < n; i++) out[a + i] += wave(i / RATE, i / n) * loud * Math.min(1, i / 90, (n - i) / 300);
}
// Grease pencil: rough noise that drags and catches.
for (const s of STROKES) {
  let [low, mid] = [0, 0];
  put(s.at, s.long, 0.2, (t) => {
    low += 0.23 * mid;
    mid += 0.23 * (noise() - low - mid / 1.1);
    return mid * (0.55 + 0.45 * Math.abs(Math.sin(t * 17 + Math.sin(t * 7) * 3)));
  });
}
// Tape going on.
for (let i = 0; i < 9; i++)
  put(in_('walk', 0) - 0.2 + i * 0.12 + 0.3, 0.09, 0.22, (t) => noise() * Math.exp(-t * 55) + Math.sin(2 * Math.PI * 130 * t) * Math.exp(-t * 40));
// Keys that get nowhere.
for (let i = 0; i < 8; i++)
  put(T.in.from + 0.8 + i * 0.55, 0.07, 0.32, (t) => noise() * Math.exp(-t * 130) + 0.6 * Math.sin(2 * Math.PI * 210 * t) * Math.exp(-t * 70));
// Cards and counters.
const knock = (at, f, loud = 0.16) =>
  put(at, 0.9, loud, (t) => Math.exp(-t * 7) * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 3.9 * t) * Math.exp(-t * 18)));
knock(T.out.from + 1.6, 196);
knock(T.grey.from + 1.5, 220);
knock(in_('name', 0.36), 246.9);
knock(T.zoom.from + 2.0, 174.6);
[261.6, 293.7, 329.6, 392, 440, 523.3, 587.3].forEach((f, i) => knock(T.every.from + 1.3 + i * 0.16, f, 0.12));
[196, 246.9, 293.7, 392].forEach((f, i) => knock(T.end.from + 0.5 + i * 0.2, f, 0.18));
// The room: a slow chord, lower while the keyboard is stuck.
for (let i = 0; i < N; i++) {
  const t = i / RATE;
  const stuck = t > T.in.from && t < T.out.to ? 1 : 0;
  const notes = stuck ? [87.3, 130.8, 138.6] : [98, 146.8, 246.9];
  const fade = Math.min(1, t / 2, (END - t) / 2.5);
  out[i] += notes.reduce((s, f, k) => s + Math.sin(2 * Math.PI * f * t + Math.sin(t * (0.4 + k * 0.13))), 0) * 0.014 * fade;
}
const wav = Buffer.alloc(44 + N * 2);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + N * 2, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) wav.writeInt16LE(Math.round(Math.tanh(out[i]) * 30000), 44 + i * 2);
writeFileSync(process.argv[2], wav);

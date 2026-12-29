// node make.mjs [film] [sound] [join]   Everything from the pictures to the finished files; without words, all three.
//   film   every picture of the film, build/film.mp4 (FAST=1 uses the second graphics card; most of an hour)
//   sound  the music and the noises, build/sound.wav
//   join   critwall.mp4, a small one for places with a limit of 10 MB, the captions and the poster
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { LENGTH, SCENES } from './lines.mjs';

const want = process.argv.slice(2), does = (x) => !want.length || want.includes(x);
const run = (cmd, ...args) => execFileSync(cmd, args.map(String), { stdio: ['ignore', 'inherit', 'inherit'] });
const ff = (...args) => run('ffmpeg', '-y', '-loglevel', 'error', ...args);
if (does('film')) run('node', 'render.mjs', 'build/film.mp4', 0, LENGTH, 1920, process.env.SAMPLES ?? 120);
if (does('sound')) run('node', 'sound.mjs', 'build/sound.wav');
if (does('join')) {
  const loud = ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', 48000];
  ff('-i', 'build/film.mp4', '-i', 'build/sound.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', 21, '-maxrate', '6M', '-bufsize', '12M', '-pix_fmt', 'yuv420p', ...loud, '-c:a', 'aac', '-b:a', '160k', '-t', LENGTH, '-movflags', '+faststart', 'critwall.mp4');
  const rate = `${Math.floor((9.3 * 8 * 1000) / LENGTH) - 96}k`, small = ['-vf', 'scale=1280:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-b:v', rate, '-pix_fmt', 'yuv420p', '-passlogfile', 'build/pass'];
  ff('-i', 'critwall.mp4', ...small, '-pass', 1, '-an', '-f', 'null', '-');
  ff('-i', 'critwall.mp4', ...small, '-pass', 2, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', 'critwall-small.mp4');
  ff('-ss', SCENES.find((s) => s.id === 'notes').start + 8.6, '-i', 'build/film.mp4', '-frames:v', 1, '-q:v', 2, 'poster.jpg');
  const clock = (t) => new Date(t * 1000).toISOString().slice(11, 23);
  let vtt = 'WEBVTT\n\nNOTE The words of voice/scripts.md. They are read here until somebody speaks them.\n';
  for (const s of SCENES) { const parts = s.says.match(/[^.?!]+[.?!]+/g).map((x) => x.trim()), lines = []; for (const p of parts) { if (lines.length && (lines.at(-1) + p).length < 74) lines[lines.length - 1] += ` ${p}`; else lines.push(p); }
    const all = lines.join('').length, span = Math.min(s.seconds - 0.6, all / 13 + 1); let at = s.start + 0.3; for (const l of lines) { const d = (span * l.length) / all; vtt += `\n${clock(at)} --> ${clock(at + d)}\n${l}\n`; at += d; } }
  writeFileSync('critwall.vtt', vtt);
}

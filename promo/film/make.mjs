// node make.mjs [film] [sound] [voice] [join]   Everything from the pictures to the finished files; without words, all four.
//   film   every picture of the film, build/film.mp4 (FAST=1 uses the second graphics card; most of an hour)
//   sound  the music and the noises, build/sound.wav
//   voice  the recording, every phrase at its picture, build/voice.wav, and the captions
//   join   critwall.mp4, a small one for places with a limit of 10 MB, and the poster
import { execFileSync } from 'node:child_process';
import { LENGTH, SCENES } from './lines.mjs';

const want = process.argv.slice(2), does = (x) => !want.length || want.includes(x);
const run = (cmd, ...args) => execFileSync(cmd, args.map(String), { stdio: ['ignore', 'inherit', 'inherit'] });
const ff = (...args) => run('ffmpeg', '-y', '-loglevel', 'error', ...args);
if (does('film')) run('node', 'render.mjs', 'build/film.mp4', 0, LENGTH, 1920, process.env.SAMPLES ?? 120);
if (does('sound')) run('node', 'sound.mjs', 'build/sound.wav');
if (does('voice')) run('node', 'voice.mjs');
if (does('join')) {
  // The music steps back while somebody speaks, and is a little lower all the time.
  const mix = '[2:a]asplit=2[v][key];[1:a]volume=-7dB,highpass=f=30[m];[m][key]sidechaincompress=threshold=0.02:ratio=3.5:attack=60:release=650:makeup=1[low];[v]pan=stereo|c0=c0|c1=c0[vv];[low][vv]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]';
  ff('-i', 'build/film.mp4', '-i', 'build/sound.wav', '-i', 'build/voice.wav', '-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', 21, '-maxrate', '6M', '-bufsize', '12M', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-t', LENGTH, '-movflags', '+faststart', 'critwall.mp4');
  const rate = `${Math.floor((9.3 * 8 * 1000) / LENGTH) - 96}k`, small = ['-vf', 'scale=1280:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-b:v', rate, '-pix_fmt', 'yuv420p', '-passlogfile', 'build/pass'];
  ff('-i', 'critwall.mp4', ...small, '-pass', 1, '-an', '-f', 'null', '-');
  ff('-i', 'critwall.mp4', ...small, '-pass', 2, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', 'critwall-small.mp4');
  ff('-ss', SCENES.find((s) => s.id === 'layers').start + 8, '-i', 'build/film.mp4', '-frames:v', 1, '-q:v', 2, 'poster.jpg');
}

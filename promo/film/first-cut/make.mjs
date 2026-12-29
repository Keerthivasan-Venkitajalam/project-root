// Makes the film.   node make.mjs            frames, sound, captions, film
//                   node make.mjs look <dir> <seconds…>   single pictures, to check
// Needs ffmpeg and Microsoft Edge, after npm install at the top of the repository.
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { END, FPS, LINES, T } from './lines.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const work = join(here, '../../build/film');
const [what = 'all', ...rest] = process.argv.slice(2);
const total = Math.round(END * FPS);
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });

async function draw(frames, name) {
  const type = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png' };
  const server = http
    .createServer((q, r) => {
      const f = join(here, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(here) || !existsSync(f) || !statSync(f).isFile()) return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': type[extname(f)] ?? 'text/plain' });
      createReadStream(f).pipe(r);
    })
    .listen(0, '127.0.0.1');
  await new Promise((ok) => server.once('listening', ok));
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const workers = Math.min(3, frames.length);
    await Promise.all(
      Array.from({ length: workers }, async (_, k) => {
        const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
        page.on('pageerror', (e) => console.log(String(e)));
        await page.goto(`http://127.0.0.1:${server.address().port}/film.html`);
        await page.waitForFunction(() => window.ready, undefined, { timeout: 60000 });
        for (let i = k; i < frames.length; i += workers) {
          await page.evaluate((n) => window.seek(n), frames[i]);
          writeFileSync(name(frames[i]), await page.screenshot({ type: 'jpeg', quality: 93 }));
        }
      }),
    );
  } finally {
    await browser.close();
    server.close();
  }
}

if (what === 'look') {
  const [dir, ...seconds] = rest;
  mkdirSync(dir, { recursive: true });
  await draw(
    seconds.map((s) => Math.round(Number(s) * FPS)),
    (f) => join(dir, `${(f / FPS).toFixed(1).padStart(5, '0')}.jpg`),
  );
  console.log(
    `film ${END.toFixed(1)} s`,
    Object.entries(T)
      .map(([k, v]) => `${k} ${v.from.toFixed(1)}-${v.to.toFixed(1)}`)
      .join(', '),
  );
} else {
  mkdirSync(join(work, 'frames'), { recursive: true });
  const frame = (f) => join(work, 'frames', `${String(f).padStart(5, '0')}.jpg`);
  await draw(
    Array.from({ length: total }, (_, i) => i),
    frame,
  );
  const clock = (s, dot) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', dot);
  writeFileSync(
    join(here, 'critwall.vtt'),
    `WEBVTT\n\n${LINES.map((l) => `${clock(T[l.id].from, '.')} --> ${clock(T[l.id].to, '.')}\n${l.text}\n`).join('\n')}`,
  );
  execFileSync('node', [join(here, 'sound.mjs'), join(work, 'sound.wav')]);
  const film = join(here, 'critwall.mp4');
  const rate = Math.floor((9.3e6 * 8) / END / 1000 - 140);
  const picture = ['-framerate', String(FPS), '-i', join(work, 'frames', '%05d.jpg'), '-i', join(work, 'sound.wav')];
  const look = [
    '-vf',
    'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-b:v',
    `${rate}k`,
    '-passlogfile',
    join(work, 'pass'),
  ];
  ffmpeg(...picture, ...look, '-pass', '1', '-an', '-f', 'null', '-');
  ffmpeg(
    ...picture,
    ...look,
    '-pass',
    '2',
    '-af',
    'loudnorm=I=-17:TP=-1.5:LRA=11,aresample=44100',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-shortest',
    '-movflags',
    '+faststart',
    film,
  );
  ffmpeg('-ss', String(T.out.from + 2.4), '-i', film, '-frames:v', '1', '-q:v', '3', join(here, 'poster.jpg'));
  rmSync(join(work, 'frames'), { recursive: true });
  console.log(film, `${END.toFixed(1)} s`, `${(statSync(film).size / 1e6).toFixed(1)} MB`);
}

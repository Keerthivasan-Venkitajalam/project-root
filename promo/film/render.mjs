// node render.mjs <out.mp4> [from second] [to second] [width] [samples] [frames a second]
// Films a stretch. The shutter is open for half of every frame. Pictures go straight to ffmpeg, none stay on disk.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { open } from './still.mjs';
import { LENGTH } from './lines.mjs';
const [out, a = 0, b = LENGTH, width = 1920, samples = 120, fps = 30] = process.argv.slice(2).map((v, i) => (i ? +v : v));
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', out], { stdio: ['pipe', 'inherit', 'inherit'] });
let film = await open(); const n = Math.round((b - a) * fps), t0 = Date.now(), moments = Math.min(8, samples);
for (let i = 0; i < n; i++) {
  const steps = Array.from({ length: moments }, (_, k) => Math.min(LENGTH - 0.001, a + (i + (k / moments) * 0.5) / fps));
  for (let tries = 0; ; tries++) {
    const shot = await Promise.race([film.page.evaluate(async (s) => { const url = await window.render(s); return document.querySelector('canvas').getContext('webgl2').isContextLost() ? null : url; }, { steps, width, height: (width * 9) / 16, samples, frame: i }), new Promise((ok) => setTimeout(ok, 20000, null))]).catch(() => null);
    if (shot) { if (!ff.stdin.write(Buffer.from(shot.split(',')[1], 'base64'))) await once(ff.stdin, 'drain'); break; }
    if (tries > 4) throw new Error(`no picture at ${steps[0]}`);
    console.log(`the card gave up at ${steps[0].toFixed(2)} s, starting it again`); await film.quit(); film = await open();
  }
  if (i % (fps * 10) === 0) console.log(`${(a + i / fps).toFixed(0)} s   ${((Date.now() - t0) / (i + 1)).toFixed(0)} ms a picture`);
}
ff.stdin.end(); await once(ff, 'close'); console.log('done', out); await film.close();

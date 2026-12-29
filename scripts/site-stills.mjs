// Photographs the studio for everybody who does not get it live: no graphics card, less motion, short windows.
// Needs `npm run build:site` first and a computer with a graphics card. Then build the website again.
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { chromium } from 'playwright-core';

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((q, r) => {
  const file = `dist-site${q.url === '/' ? '/index.html' : q.url.split('?')[0]}`;
  if (!existsSync(file)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise((done) => server.on('listening', done));
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'msedge', args: ['--use-angle=default', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on('pageerror', (e) => console.log(e.message));
page.on('console', (m) => m.type() !== 'log' && console.log(m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForSelector('.live', { timeout: 30_000 });
await page.waitForTimeout(1500);
mkdirSync('site/stills', { recursive: true });
// How far each scene has come when the picture is taken.
const WHEN = { hero: 0, layers: 0, aesthetic: 0.45, flow: 1, accessibility: 0.45, persona: 0.62, compare: 1 };
for (const [name, near] of Object.entries(WHEN)) {
  const url = await page.evaluate(
    ([name, near]) => {
      const c = document.querySelector('#studio');
      c.still(name, near);
      const flat = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 });
      flat.getContext('2d').drawImage(c, 0, 0, 1600, 1000);
      return flat.toDataURL('image/webp', 0.86);
    },
    [name, near],
  );
  writeFileSync(`site/stills/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
server.close();

// Takes the example page apart for the website: ground, pictures, words, links and names, each as a sheet of its own,
// and the same page in the light of the aesthetic reviewer. Run it again when site/examples/club-1.html changes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const out = 'site/sheets';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' });
await page.goto(pathToFileURL(resolve('site/examples/club-1.html')).href);
await page.waitForTimeout(500);
const height = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));

const cdp = await page.context().newCDPSession(page);
await cdp.send('DOM.enable');
await cdp.send('Accessibility.enable');
await cdp.send('DOM.getDocument', { depth: 0 });
const names = [];
for (const n of (await cdp.send('Accessibility.getFullAXTree')).nodes) {
  const role = n.role?.value;
  if (n.ignored || !['link', 'button', 'heading', 'image', 'StaticText', 'textbox', 'table', 'LayoutTable'].includes(role)) continue;
  try {
    const q = (await cdp.send('DOM.getBoxModel', { backendNodeId: n.backendDOMNodeId })).model.border;
    names.push({ role, name: n.name?.value ?? '', x: q[0], y: q[1], w: q[2] - q[0], h: q[7] - q[1] });
  } catch {
    // It has no box, so it has no place on the sheet.
  }
}

const box = () => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  const r = e.getBoundingClientRect();
  return {
    x: Math.round(r.x),
    y: Math.round(r.y + scrollY),
    w: Math.round(r.width),
    h: Math.round(r.height),
    text: (e.innerText || e.placeholder || '').trim(),
  };
};
const stops = [];
for (let i = 0; i < 60; i++) {
  await page.keyboard.press('Tab');
  const s = await page.evaluate(box);
  if (!s) break;
  stops.push(s);
}
await page.evaluate(() => {
  document.activeElement?.blur();
  scrollTo(0, 0);
});
const links = await page.evaluate(() =>
  [...document.querySelectorAll('a[href]')].map((e) => {
    const r = e.getBoundingClientRect();
    return {
      x: Math.round(r.x),
      y: Math.round(r.y + scrollY),
      w: Math.round(r.width),
      h: Math.round(r.height),
      text: e.innerText.trim(),
      to: e.getAttribute('href'),
    };
  }),
);

const buttons = await page.evaluate(() =>
  [...document.querySelectorAll('.btn')].map((e) => {
    const r = e.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height];
  }),
);

const maker = await browser.newPage();
const save = async (name, png, how = 'plain', quality = 0.86) => {
  const url = await maker.evaluate(
    async ([src, how, quality, buttons]) => {
      const i = new Image();
      i.src = src;
      await i.decode();
      const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height });
      const x = c.getContext('2d');
      x.drawImage(i, 0, 0);
      if (how === 'blue') {
        const d = x.getImageData(0, 0, c.width, c.height);
        const a = d.data;
        const inside = (k, [x, y, w, h]) => {
          const [px, py] = [((k / 4) % c.width) / 1.5, Math.floor(k / 4 / c.width) / 1.5];
          return px >= x && px < x + w && py >= y && py < y + h && a[k] > 200;
        };
        for (let k = 0; k < a.length; k += 4) {
          const v = (a[k] * 0.3 + a[k + 1] * 0.59 + a[k + 2] * 0.11) / 255;
          // The two oranges of the page, pulled apart. Everything else is only blue.
          const button = buttons.findIndex((q) => inside(k, q));
          const t = Math.min(1, Math.max(0, (a[k + 1] - 87) / 160));
          const under = button === 1 ? [255, 255, 255] : [96, 190, 255];
          const [r, g, b] = button >= 0 ? under.map((u) => u * (1 - t) + 12 * t) : [8 + 90 * v, 22 + 150 * v, 74 + 180 * v];
          a[k] = r;
          a[k + 1] = g;
          a[k + 2] = b;
        }
        x.putImageData(d, 0, 0);
      }
      return c.toDataURL('image/webp', quality);
    },
    [`data:image/png;base64,${png.toString('base64')}`, how, quality, buttons],
  );
  writeFileSync(`${out}/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
};
const shot = () => page.screenshot({ fullPage: true, omitBackground: true });
const whole = await shot();
await save('whole', whole, 'plain', 0.9);
await save('blue', whole, 'blue');
const bare = '*,*::before,*::after{background:none!important;border-color:transparent!important;box-shadow:none!important}';
for (const [name, css] of [
  ['words', `${bare}*{color:#eef4ff!important}::placeholder{color:#eef4ff!important}img,svg{visibility:hidden!important}`],
  ['pictures', `${bare}*,::placeholder{color:transparent!important}`],
  ['ground', '*,::placeholder{color:transparent!important}img,svg{visibility:hidden!important}'],
]) {
  const style = await page.addStyleTag({ content: css });
  await page.waitForTimeout(150);
  await save(name, await shot());
  await style.evaluate((e) => e.remove());
}

// What a screen reader gets, written where it stands on the page.
const font = readFileSync('site/fonts/atkinson-mono.woff2').toString('base64');
const drawn = await maker.evaluate(
  async ([names, links, height, font]) => {
    const f = new FontFace('Mono', `url(data:font/woff2;base64,${font})`, { weight: '200 800' });
    document.fonts.add(await f.load());
    const canvas = () => {
      const c = Object.assign(document.createElement('canvas'), { width: 1920, height: Math.round(height * 1.5) });
      const x = c.getContext('2d');
      x.scale(1.5, 1.5);
      return [c, x];
    };
    const [a, c] = canvas();
    const inside = (p, q) => p !== q && p.x >= q.x - 3 && p.y >= q.y - 3 && p.x + p.w <= q.x + q.w + 3 && p.y + p.h <= q.y + q.h + 3;
    c.textBaseline = 'middle';
    for (const n of names) {
      const big = n.role === 'image';
      if (!['link', 'button', 'image', 'textbox'].includes(n.role)) continue;
      c.strokeStyle = big ? '#ff7a6b' : 'rgba(255,138,122,.6)';
      c.lineWidth = big ? 3 : 1.5;
      c.beginPath();
      c.roundRect(n.x + 1, n.y + 1, n.w - 2, n.h - 2, 6);
      c.stroke();
      if (big) {
        c.fillStyle = '#ff9c8f';
        c.font = '600 34px Mono';
        c.fillText('image', n.x + 28, n.y + 44);
      }
    }
    for (const n of names) {
      if (!['StaticText', 'heading', 'textbox'].includes(n.role) || !n.name) continue;
      if (n.role === 'StaticText' && names.some((h) => h.role === 'heading' && (inside(n, h) || (h.name === n.name && Math.abs(h.y - n.y) < 40)))) continue;
      const words = n.name.split(/\s+/);
      c.fillStyle = n.role === 'heading' ? '#fff0ec' : '#ffc9c0';
      const most = Math.max(1, Math.round(n.h / (n.h > 90 ? 58 : 32)));
      let rows = [n.name];
      for (let s = Math.min(48, (n.h / most) * (n.role === 'textbox' ? 0.36 : 0.7)); s > 8; s -= 0.5) {
        c.font = `500 ${s}px Mono`;
        rows = [''];
        for (const w of words) {
          const l = `${rows.at(-1)} ${w}`.trim();
          if (c.measureText(l).width > n.w + 4 && rows.at(-1)) rows.push(w);
          else rows[rows.length - 1] = l;
        }
        if (rows.length <= most && Math.max(...rows.map((l) => c.measureText(l).width)) <= n.w + 6) break;
      }
      const pad = n.role === 'textbox' ? 10 : 0;
      rows.forEach((l, i) => {
        c.fillText(l, n.x + pad, n.y + (n.h / rows.length) * (i + 0.5));
      });
    }
    const [b, w] = canvas();
    for (const l of links) {
      w.fillStyle = 'rgba(255,173,51,.16)';
      w.strokeStyle = '#ffad33';
      w.lineWidth = 2;
      w.beginPath();
      w.roundRect(l.x + 1, l.y + 1, l.w - 2, l.h - 2, 6);
      w.fill();
      w.stroke();
    }
    return [a.toDataURL('image/webp', 0.9), b.toDataURL('image/webp', 0.9)];
  },
  [names, links, height, font],
);
['names', 'links'].forEach((n, i) => {
  writeFileSync(`${out}/${n}.webp`, Buffer.from(drawn[i].split(',')[1], 'base64'));
});
const image = names.find((n) => n.role === 'image');
writeFileSync(`${out}/facts.json`, `${JSON.stringify({ height, stops, links, image: { x: image.x, y: image.y, w: image.w, h: image.h } })}\n`);
console.log(height, stops.length, stops.map((s) => s.text).join(' | '), links.length, JSON.stringify(image));
await browser.close();

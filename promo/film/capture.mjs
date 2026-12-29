// Photographs the seven pages and notes where each marked thing is.   node capture.mjs
// Which things are marked comes from the saved reviews in research/.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const site = 'https://www.keerthivasan.site/';
const review = (p) => JSON.parse(readFileSync(new URL(`research/${p}.json`, import.meta.url), 'utf8'));
const places = (p, rule) =>
  review(p)
    .findings.filter((f) => f.rule === rule)
    .flatMap((f) => f.places.map((x) => x.selector));
const browser = await chromium.launch({ channel: 'msedge' });
const out = {};
async function shot(name, path, size, marks = {}, detail = false) {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: name === 'zoom' ? 3 : 1.5 });
  await page.goto(site + path, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(6000);
  const boxes = {};
  // Sections appear as they are scrolled to, so the page is walked down to the first mark.
  const first = Object.values(marks).flat()[0];
  if (first && detail) {
    for (let i = 0; i < 60; i++) {
      const top = await page.evaluate((q) => document.querySelector(q)?.getBoundingClientRect().top ?? 0, first);
      if (Math.abs(top - size.height * 0.45) < 60) break;
      const before = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, Math.max(-500, Math.min(500, top - size.height * 0.45)));
      await page.waitForTimeout(250);
      if (before === (await page.evaluate(() => scrollY))) break;
    }
    await page.waitForTimeout(2500);
  }
  for (const [key, selectors] of Object.entries(marks)) {
    boxes[key] = [];
    for (const s of selectors) {
      const r = await page.evaluate((q) => {
        const e = document.querySelector(q);
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return b.width && b.bottom > 0 && b.top < innerHeight ? { x: b.x, y: b.y, w: b.width, h: b.height, text: e.textContent.trim().slice(0, 80) } : null;
      }, s);
      if (r) boxes[key].push(r);
    }
    console.log(name, key, boxes[key].length, JSON.stringify(boxes[key].slice(0, 2)));
  }
  await page.screenshot({ path: new URL(`shots/${name}.png`, import.meta.url).pathname.slice(1) });
  out[name] = { w: size.width, h: size.height, boxes };
  await page.close();
}
const wide = { width: 1280, height: 900 };
await shot('index', '', wide);
await shot('home', 'home', wide);
await shot('about', 'about', wide, { name: places('about', 'label-in-name') });
await shot('projects', 'projects', wide);
await shot('feats', 'feats', wide);
await shot('resume', 'resume', wide);
await shot('terminal', 'terminal', wide, { trap: places('terminal', 'keyboard-trap') });
// A close-up of the front page's menu, where the grey is, cut from the same window.
{
  const page = await browser.newPage({ viewport: wide, deviceScaleFactor: 3 });
  await page.goto(site, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(6000);
  const clip = { x: 330, y: 0, width: 400, height: 281 };
  const grey = [];
  for (const q of places('index', 'contrast').slice(0, 2)) {
    const b = await page.locator(q).first().boundingBox();
    grey.push({ x: b.x - clip.x, y: b.y - clip.y, w: b.width, h: b.height });
  }
  console.log('close grey', JSON.stringify(grey));
  await page.screenshot({ path: new URL('shots/close.png', import.meta.url).pathname.slice(1), clip });
  out.close = { w: clip.width, h: clip.height, boxes: { grey } };
  await page.close();
}
// The phone-width print: the first place with words cut off that shows something on the screen.
await shot('zoom', 'projects', { width: 320, height: 568 }, { cut: places('projects', 'cut-at-zoom').slice(Number(process.env.CUT ?? 4)) }, true);
await browser.close();
writeFileSync(new URL('shots/shots.json', import.meta.url), JSON.stringify(out, null, 1));

// node patches.mjs [near] [pages]   Close-ups of the front page in high resolution, the focus rings, and the other eight pages.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const want = process.argv.slice(2), does = (x) => !want.length || want.includes(x), b = await chromium.launch({ channel: 'msedge' });
const visit = async (path, scale, extra = '') => { const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale, reducedMotion: 'reduce' }); await p.goto(`https://vercel.com/${path}`, { waitUntil: 'load', timeout: 45000 }); await p.addStyleTag({ content: `*{content-visibility:visible!important}${extra}` }); await p.waitForTimeout(1800); await p.evaluate(async () => { for (let y = 0; y < Math.min(9000, document.body.scrollHeight); y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)); } scrollTo(0, 0); }); await p.waitForTimeout(900); return p; };
if (does('near')) {
  const p = await visit('', 4), clip = (n, y, h) => p.screenshot({ path: `layers/near-${n}.jpg`, type: 'jpeg', quality: 92, fullPage: true, clip: { x: 0, y, width: 1280, height: h } });
  await clip('hero', 0, 720); await clip('cards', 3440, 760); await clip('deploy', 4330, 300); await clip('foot', 4800, 420);
  { const h = await visit('', 12); await h.screenshot({ path: 'layers/near-badge.png', clip: { x: 290, y: 52, width: 360, height: 90 } }); await h.close(); }
  const front = JSON.parse(readFileSync('research/front.json', 'utf8')), rings = [];
  for (const [i, pl] of front.objected[0].places.entries()) { const e = p.locator(pl.selector).first(); await p.keyboard.press('Tab'); await e.focus(); await p.waitForTimeout(350);
    const r = await e.evaluate((x) => { const q = x.getBoundingClientRect(); return { x: q.x, y: q.y + scrollY, w: q.width, h: q.height, text: (x.innerText || x.ariaLabel || '').trim().replace(/\s+/g, ' ') }; }); const c = { x: Math.max(0, r.x - 24), y: Math.max(0, r.y - 24), width: r.w + 48, height: r.h + 48 };
    await p.screenshot({ path: `layers/ring-${i}.png`, fullPage: true, clip: c }); rings.push({ ...r, clip: c }); }
  writeFileSync('layers/rings.json', JSON.stringify(rings)); console.log(rings.map((r) => `${r.text} ${Math.round(r.x)},${Math.round(r.y)}`)); await p.close();
  const q = await visit('', 4, '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'); const r = await q.locator('section > a[href="/agents"]').first().evaluate((x) => { const o = x.getBoundingClientRect(); return { x: o.x, y: o.y + scrollY }; });
  await q.screenshot({ path: 'layers/near-spaced.png', fullPage: true, clip: { x: r.x, y: r.y, width: 605, height: 280 } }); await q.close();
}
if (does('pages')) { const sizes = {}; await Promise.all([['pricing', 'templates', 'ai', 'enterprise'], ['docs', 'blog', 'customers', 'security']].map(async (list) => { for (const n of list) { const p = await visit(n, 1); const h = Math.min(5654, await p.evaluate(() => document.documentElement.scrollHeight)); await p.screenshot({ path: `site/pages/${n}.jpg`, type: 'jpeg', quality: 86, fullPage: true, clip: { x: 0, y: 0, width: 1280, height: h } }); sizes[n] = h; await p.close(); } })); writeFileSync('site/pages/sizes.json', JSON.stringify(sizes)); console.log(sizes); }
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))]); process.exit();

// node layers.mjs   Takes the front page of vercel.com apart: ground, pictures, words, ways and names, each as a sheet of its own.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('layers', { recursive: true });
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
await p.goto('https://vercel.com/', { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(2500);
await p.addStyleTag({ content: '*{content-visibility:visible!important}' });
await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); }); await p.waitForTimeout(1500);
const height = await p.evaluate(() => document.documentElement.scrollHeight), facts = { when: new Date().toISOString(), height };
await p.screenshot({ path: 'layers/whole.png', fullPage: true });
// What a screen reader is given, from the browser's own tree
const cdp = await p.context().newCDPSession(p); await cdp.send('DOM.enable'); await cdp.send('Accessibility.enable'); await cdp.send('DOM.getDocument', { depth: 0 });
const { nodes } = await cdp.send('Accessibility.getFullAXTree'); facts.names = [];
for (const n of nodes) { const role = n.role?.value; if (n.ignored || !['link', 'button', 'heading', 'image', 'StaticText', 'navigation', 'main', 'contentinfo', 'banner', 'tab', 'textbox', 'switch'].includes(role)) continue;
  try { const { model } = await cdp.send('DOM.getBoxModel', { backendNodeId: n.backendDOMNodeId }), q = model.border; facts.names.push({ role, name: n.name?.value ?? '', level: n.properties?.find((x) => x.name === 'level')?.value?.value, x: q[0], y: q[1], w: q[2] - q[0], h: q[7] - q[1] }); } catch { /* not on the page */ } }
facts.ways = await p.evaluate(() => [...document.querySelectorAll('a[href],button')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((e) => { const r = e.getBoundingClientRect(); return { on: e.tagName, to: e.href ?? null, text: (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60), x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; }).filter((r) => r.w > 2));
facts.words = await p.evaluate(() => { const o = [], w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const n = w.currentNode; if (!n.data.trim() || !n.parentElement.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width > 1) o.push({ size: parseFloat(getComputedStyle(n.parentElement).fontSize), text: n.data.trim().slice(0, 50), x: r.x, y: r.y + scrollY, w: r.width, h: r.height }); } return o; });
facts.boxes = await p.evaluate(() => { const o = []; for (const e of document.querySelectorAll('main *, header *, footer *')) { const c = getComputedStyle(e), r = e.getBoundingClientRect(); if (r.width < 20 || r.height < 12 || !e.checkVisibility()) continue; const bg = c.backgroundColor; if ((bg !== 'rgba(0, 0, 0, 0)' && !/, 0\)$/.test(bg)) || parseFloat(c.borderTopWidth) || /inset|0px 0px 0px 1px/.test(c.boxShadow)) o.push({ bg, x: r.x, y: r.y + scrollY, w: r.width, h: r.height }); } return o; });
// The sheets
const sheet = async (name, css) => { const s = await p.addStyleTag({ content: css }); await p.waitForTimeout(400); await p.screenshot({ path: `layers/${name}.png`, fullPage: true, omitBackground: true }); await s.evaluate((e) => e.remove()); };
const bare = '*,*::before,*::after{transition:none!important;animation:none!important}';
await sheet('words', `${bare}html,body,*,*::before,*::after{background:none!important;border-color:transparent!important;box-shadow:none!important;outline-color:transparent!important}img,svg,canvas,video,picture{visibility:hidden!important}`);
await sheet('pictures', `${bare}html,body,*,*::before,*::after{background:none!important;border-color:transparent!important;box-shadow:none!important;color:transparent!important;-webkit-text-fill-color:transparent!important}`);
await sheet('ground', `${bare}html,body{background:none!important}*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important}img,svg,canvas,video,picture{visibility:hidden!important}`);
writeFileSync('layers/facts.json', JSON.stringify(facts));
console.log(height, Object.fromEntries(Object.entries(facts).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])), facts.names.filter((n) => !n.name).map((n) => `${n.role} ${Math.round(n.x)},${Math.round(n.y)}`).slice(0, 12));
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))]); process.exit();

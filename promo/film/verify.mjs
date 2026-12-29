// node verify.mjs   Measures again, without critwall, everything the film says about vercel.com, and takes a picture of each place.
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge' }), out = {}, dir = 'site/';
const visit = async (o = {}) => { const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, ...o }); await p.goto('https://vercel.com/', { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(2500); await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)); } scrollTo(0, 0); }); await p.addStyleTag({ content: '*{content-visibility:visible!important}' }); await p.waitForTimeout(700); return p; };
const p = await visit(); out.title = await p.title(); out.when = new Date().toISOString(); out.height = await p.evaluate(() => document.documentElement.scrollHeight);
out.viewport = await p.evaluate(() => [...document.querySelectorAll('meta[name=viewport]')].map((m) => m.outerHTML));
// 1. the link without a name: what the browser itself hands to a screen reader
const cdp = await p.context().newCDPSession(p); await cdp.send('Accessibility.enable');
const name = async (sel, n = 0) => { const { node } = await cdp.send('DOM.describeNode', { objectId: (await cdp.send('Runtime.evaluate', { expression: `document.querySelectorAll(${JSON.stringify(sel)})[${n}]` })).result.objectId }); const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { backendNodeId: node.backendNodeId, fetchRelatives: false }); return nodes.map((x) => ({ role: x.role?.value, name: x.name?.value, description: x.description?.value })); };
const cards = 'section > a[data-cdp-track*="homepage_latest_card"]'; out.cards = [];
for (let i = 0; i < (await p.locator(cards).count()); i++) out.cards.push({ ax: await name(cards, i), ...(await p.locator(cards).nth(i).evaluate((e) => { const r = e.getBoundingClientRect(); return { href: e.href, text: e.innerText.slice(0, 80), x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; })) });
// 2. both "Deploy now"
out.deploy = await p.evaluate(() => [...document.querySelectorAll('a')].filter((a) => /^deploy now$/i.test(a.innerText.trim())).map((a) => { const r = a.getBoundingClientRect(); return { href: a.href, x: r.x, y: r.y + scrollY, w: r.width, h: r.height, shown: a.checkVisibility() }; }));
// 3. the badge
out.badge = await p.evaluate(() => { const s = [...document.querySelectorAll('[data-slot=badge-label]')].find((e) => e.textContent.trim() === 'New'); if (!s) return null; const chain = []; for (let e = s; e; e = e.parentElement) { const c = getComputedStyle(e); if (c.backgroundColor !== 'rgba(0, 0, 0, 0)' || e === s) chain.push([e.tagName, c.color, c.backgroundColor, c.fontSize]); } const r = s.getBoundingClientRect(); return { chain, x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; });
if (out.badge) await p.screenshot({ path: `${dir}badge.png`, clip: { x: out.badge.x - 30, y: out.badge.y - 12, width: 420, height: 48 } });
// 4. the two whites, and the edge
out.edge = await p.evaluate(() => [...document.querySelectorAll('main > div:nth-of-type(3) > div')].map((e) => { const r = e.getBoundingClientRect(); return { cls: e.className.slice(0, 60), x: r.x, y: r.y + scrollY, w: r.width }; }));
out.whites = await p.evaluate(() => { const n = {}; for (const e of document.querySelectorAll('*')) { const c = getComputedStyle(e).backgroundColor; if (/250, 250, 250|255, 255, 255/.test(c) && !/, 0\)/.test(c)) n[c] = (n[c] ?? 0) + 1; } return n; });
// 5. every press of Tab, where it lands, and what changes there
out.stops = []; for (let i = 0; i < 130; i++) { await p.keyboard.press('Tab'); const s = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { on: e.tagName, text: (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 40), x: r.x, y: r.y + scrollY, w: r.width, h: r.height, outline: `${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor}`, shadow: c.boxShadow.slice(0, 80) }; }); if (!s) break; out.stops.push(s); if (i < 12) await p.screenshot({ path: `${dir}tab-${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 88 }); }
await p.close();
// 6. wider spacing, as WCAG 1.4.12 describes it
const q = await visit(); const at = q.locator(cards).nth(1), box = async (n) => { const r = await at.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height, inside: e.scrollHeight, seen: e.clientHeight }; }); await q.screenshot({ path: `${dir}spaced-${n}.png`, fullPage: true, clip: { x: r.x - 10, y: r.y - 10, width: r.w + 20, height: r.h + 20 } }); return r; };
out.before = await box('before'); await q.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' }); await q.waitForTimeout(500); out.after = await box('after'); await q.close();
writeFileSync(`${dir}facts.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ...out, stops: out.stops.length, first: out.stops.slice(0, 14).map((s) => `${s.text}`), cards: out.cards }, null, 1));
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))]); process.exit();

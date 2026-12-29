// node pages.mjs   Photographs the seven pages as they are, and as they behave: real clicks, real presses of Tab, real 400% zoom.
// Everything goes to pages/real/, with a list of where things are (facts.json). What the film says about a page comes from there.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const dir = `${import.meta.dirname}/pages/real/`, W = 1280, H = 720, TILE = 1440; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'msedge' }), facts = {};
const visit = async (path, opt = {}) => {
  const { width = W, height = H, scale = 2, ...more } = opt, p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: scale, ...more });
  await p.goto(`https://www.keerthivasan.site/${path}`, { waitUntil: 'load', timeout: 40000 }); await p.waitForTimeout(2200);
  const h = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < Math.min(h, 9000); y += 500) { await p.mouse.wheel(0, 500); await p.waitForTimeout(90); }
  // Ways to reach a person belong on the page, not in a film that gets copied.
  await p.addStyleTag({ content: '.film-blur{filter:blur(7px)!important}' }); await p.evaluate(() => { for (const e of document.querySelectorAll('body *')) if (!e.children.length && /@\w+\.\w|\+91/.test(e.textContent) && !/portfolio/.test(e.textContent)) e.classList.add('film-blur'); });
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(900); return p;
};
const rect = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, text: (e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60), name: e.getAttribute('aria-label') }; }), sel);
const here = (p) => p.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, on: `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? `.${e.className.split(' ')[0]}` : ''}`, text: (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40), inCard: !!e.closest('.case') }; });
const tiles = async (p, name, most) => { const h = Math.min(most, await p.evaluate(() => document.documentElement.scrollHeight)), list = []; for (let y = 0, i = 0; y < h; y += TILE, i++) { const file = `${name}-${i}.jpg`, th = Math.min(TILE, h - y); await p.screenshot({ path: dir + file, type: 'jpeg', quality: 88, fullPage: true, clip: { x: 0, y, width: W, height: th } }); list.push({ file, y, h: th }); } return { height: h, tiles: list }; };
// The first screen as a visitor meets it, with everything that comes flying in at rest.
const top = async (p, name) => { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(700); await p.screenshot({ path: `${dir}${name}-top.jpg`, type: 'jpeg', quality: 90 }); };
// Over the line with the phone number and the address in the document.
const COVER = 'position:fixed;left:772px;width:736px;top:482px;height:46px;z-index:99999;backdrop-filter:blur(11px)';
const jobs = {
  async index() {
    const fresh = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }); await fresh.goto('https://www.keerthivasan.site/', { waitUntil: 'load', timeout: 40000 }); await fresh.waitForTimeout(5000); await fresh.screenshot({ path: `${dir}index-top.jpg`, type: 'jpeg', quality: 90 }); await fresh.close();
    // In one piece: taken in parts, the page starts over and shows its loading screen.
    const p = await visit('', { scale: 1.5 }), h = await p.evaluate(() => document.documentElement.scrollHeight), f = { height: h, tiles: [{ file: 'index-0.jpg', y: 0, h }] }; await p.screenshot({ path: `${dir}index-0.jpg`, type: 'jpeg', quality: 88, fullPage: true }); f.cards = await rect(p, '#work-list > .case');
    // Where Tab goes: every stop, from the first to the one after the list.
    f.stops = []; await p.evaluate(() => document.activeElement?.blur()); for (let i = 0; i < 90; i++) { await p.keyboard.press('Tab'); const a = await p.evaluate(() => { const e = document.activeElement, list = document.querySelector('#work-list'), side = list.contains(e) ? 'in' : list.compareDocumentPosition(e) & 2 ? 'before' : 'after'; return side; }); f.stops.push({ ...(await here(p)), side: a }); if (a === 'after' && i > 5) break; }
    const c = f.cards[2]; await p.evaluate((y) => scrollTo(0, y), c.y - 200); await p.waitForTimeout(900); const at = await p.evaluate(() => scrollY); await p.mouse.click(c.x + 260, c.y - at + c.h / 2); await p.waitForTimeout(1500);
    f.opened = { y: at, expanded: await p.evaluate(() => document.querySelectorAll('.case')[2].getAttribute('aria-expanded')) }; await p.screenshot({ path: `${dir}index-open.jpg`, type: 'jpeg', quality: 90 }); return f;
  },
  async home() { const p = await visit('home'); await top(p, 'home'); const f = await tiles(p, 'home', 1440); f.meta = await p.evaluate(() => document.querySelector('meta[name=viewport]').outerHTML); return f; },
  async about() {
    const p = await visit('about'); await top(p, 'about');
    const links = await p.evaluate(() => [...document.querySelectorAll('li > a')].filter((a) => /cd |bash/.test(a.innerText)).map((a) => { const r = a.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, text: a.innerText.trim().replace(/\s+/g, ' '), name: a.getAttribute('aria-label') }; }));
    return { ...(await tiles(p, 'about', 5760)), links };
  },
  async projects() {
    const p = await visit('projects'); await top(p, 'projects'); const f = await tiles(p, 'projects', 4320);
    // 400% of a window of 1280 by 720 is a window of 320 by 180.
    const z = await visit('projects', { width: 320, height: 180, scale: 6 }); f.zoomed = await z.evaluate(() => [...document.querySelectorAll('article')].slice(0, 6).map((a) => { const r = a.getBoundingClientRect(), t = a.querySelector('h2,h3,h4'), g = document.createRange(); g.selectNodeContents(t); const q = [...g.getClientRects()].filter((x) => x.width); return { title: t.innerText.trim(), card: { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }, words: { x: Math.min(...q.map((x) => x.left)), y: Math.min(...q.map((x) => x.top)) + scrollY, right: Math.max(...q.map((x) => x.right)), bottom: Math.max(...q.map((x) => x.bottom)) + scrollY } }; }));
    f.shot = { y: Math.round(f.zoomed[0].card.y - 40), h: 420 }; await z.screenshot({ path: `${dir}projects-400.jpg`, type: 'jpeg', quality: 90, fullPage: true, clip: { x: 0, y: f.shot.y, width: 320, height: f.shot.h } }); return f;
  },
  async feats() { const p = await visit('feats'); await top(p, 'feats'); const f = await tiles(p, 'feats', 4320); f.links = await p.evaluate(() => [...document.querySelectorAll('a')].filter((a) => /view details/i.test(a.innerText)).map((a) => { const r = a.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, to: a.href }; })); return f; },
  async resume() {
    const p = await visit('resume', { reducedMotion: 'reduce', scale: 1, width: 1920, height: 1080 }); const f = { reduced: await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), moving: await p.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime === Infinity).map((a) => ({ name: a.animationName, seconds: a.effect.getComputedTiming().duration / 1000 }))), frames: [] };
    f.embed = await rect(p, 'iframe, embed, object'); await p.waitForTimeout(3500); await p.evaluate((css) => { const d = document.createElement('div'); d.style.cssText = css; document.body.append(d); }, COVER); const t0 = Date.now(); for (let i = 0; Date.now() - t0 < 3000; i++) { const at = Date.now() - t0; await p.screenshot({ path: `${dir}resume-${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 86 }); f.frames.push(at); } f.line = await p.evaluate(() => { const r = document.querySelector('.terminal-scanline').getBoundingClientRect(); return { w: r.width, h: r.height }; }); return f;
  },
  async terminal() {
    const p = await visit('terminal'), f = {}; await p.locator('.terminal-input').focus(); f.input = await here(p); await p.screenshot({ path: `${dir}terminal.jpg`, type: 'jpeg', quality: 90 }); f.scroll = await p.evaluate(() => scrollY);
    f.presses = []; for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); f.presses.push((await here(p)).on); await p.waitForTimeout(120); await p.screenshot({ path: `${dir}terminal-${i + 1}.jpg`, type: 'jpeg', quality: 88 }); } return f;
  },
};
const only = process.argv.slice(2);
await Promise.all(Object.entries(jobs).filter(([n]) => !only.length || only.includes(n)).map(async ([n, job]) => { try { facts[n] = await job(); writeFileSync(`${dir}${n}.json`, JSON.stringify(facts[n], null, 1)); } catch (e) { console.log(n, 'failed:', e.message.slice(0, 300)); } }));
for (const [n, f] of Object.entries(facts)) { const { tiles: t, stops, ...r } = f; console.log(n, t?.length, JSON.stringify({ ...r, stops: stops?.length, frames: r.frames?.length }).slice(0, 1100)); if (stops) console.log('  in cards:', stops.filter((s) => s.side === 'in').length, 'of', stops.length, JSON.stringify(stops.slice(-3))); }
await Promise.race([b.close(), new Promise((ok) => setTimeout(ok, 4000))]); process.exit(0);

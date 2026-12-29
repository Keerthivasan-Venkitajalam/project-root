// The website as a visitor gets it: built, served, and reviewed by its own reviewers.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname } from 'node:path';
import type { Page, Request } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crit } from '../src/crit.ts';
import { page as report } from '../src/report/html.ts';
import { locked, outside } from '../src/stage/frame.ts';
import type { Review } from '../src/types.ts';
import { browser, quit } from './browser.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt',
};
let server: Server;
let home = '';
const asked: string[] = [];

beforeAll(async () => {
  const built = spawnSync(process.execPath, ['scripts/build-site.mjs'], { encoding: 'utf8' });
  expect(built.status, built.stderr).toBe(0);
  server = createServer((q, r) => {
    const path = new URL(q.url!, 'http://x').pathname.replace(/\/$/, '/index.html');
    try {
      const body = readFileSync(`dist-site${path}`);
      r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain; charset=utf-8' }).end(body);
    } catch {
      asked.push(path);
      r.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  home = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
afterAll(async () => {
  server?.close();
  await quit();
});

const heavy = (r: Review) => r.findings.filter((f) => f.weight !== 'look').map((f) => `${f.rule} at ${f.places[0]!.selector}: ${f.measured}`);
const broke = (r: Review) => r.unjudged.filter((u) => u.broke).map((u) => u.why);
async function visit(work: (p: Page, sent: string[]) => Promise<void>, o: { colorScheme?: 'dark'; reducedMotion?: 'reduce' } = {}) {
  const b = await browser();
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, ...o });
  const p = await c.newPage();
  const sent: string[] = [];
  const errors: string[] = [];
  // A request that the policy of the page stops is reported too, but it never leaves the browser.
  const note = (q: Request, why = '') => void (/^(data|blob|about):/.test(q.url()) || why === 'csp' || sent.push(`${q.method()} ${q.url()} ${why}`));
  p.on('requestfinished', (q) => note(q));
  p.on('requestfailed', (q) => note(q, q.failure()?.errorText));
  p.on('pageerror', (e) => void errors.push(e.message));
  try {
    await p.goto(home);
    await p.waitForSelector('body[data-done="club"]');
    await work(p, sent);
    expect(errors).toEqual([]);
  } finally {
    await c.close();
  }
}

describe('the website', () => {
  it('plays its film, which its own policy once blocked', () =>
    visit(async (p) => {
      const seconds = await p.evaluate(async () => {
        const v = document.querySelector('video')!;
        v.preload = 'metadata';
        const known = new Promise((done) => v.addEventListener('loadedmetadata', done));
        v.load();
        await Promise.race([known, new Promise((done) => setTimeout(done, 10_000))]);
        return v.duration;
      });
      expect(seconds).toBeGreaterThan(60);
    }));

  it('passes its own review: nothing stops anyone, nothing slows anyone down', async () => {
    const r = await crit({ page: home, memory: null, browser: await browser() });
    expect(broke(r)).toEqual([]);
    expect(Object.values(r.looked).every((l) => l.length > 0)).toBe(true);
    expect(heavy(r)).toEqual([]);
  });

  it('gives the club a list, and says a week later what is fixed, new and still there', () =>
    visit(async (p) => {
      expect(await p.locator('#status').innerText()).toMatch(/^\d+ stop someone, \d+ slow someone down, \d+ worth a look\.$/);
      expect(await p.locator('.finding').count()).toBeGreaterThan(10);
      expect(await p.locator('.trace[data-sheet]').count()).toBe(4);
      expect(await p.locator('.tag').count()).toBeGreaterThan(10);
      await p.click('[data-page="club-2"]');
      await p.waitForSelector('.since');
      expect(await p.locator('.since summary').innerText()).toMatch(/^\d\d fixed, 1 new, 1 still there$/);
    }));

  it('says on the site what the command line says about the same page, apart from what needs keys and pixels', () =>
    visit(async (p) => {
      const there = await p.locator('.finding .what').evaluateAll((l) => l.map((e) => e.firstChild!.textContent!.trim()));
      const here = await crit({ page: 'site/examples/club-1.html', memory: null, browser: await browser() });
      expect(there.toSorted()).toEqual(here.findings.map((f) => f.title).toSorted());
    }));

  it('works with the keyboard: a sheet lifts, a line opens and shows its marks, and a review does not take the focus', () =>
    visit(async (p) => {
      await p.locator('.tab[data-sheet="flow"]').focus();
      await p.keyboard.press('Space');
      expect(await p.locator('.trace-flow').getAttribute('class')).toContain('off');
      await p.locator('.finding summary').first().focus();
      await p.keyboard.press('Enter');
      await p.waitForSelector('.mark.on', { state: 'attached' });
      expect(await p.locator('.pinned').getAttribute('class')).toContain('picking');
      await p.locator('[data-page="shop"]').focus();
      await p.keyboard.press('Enter');
      await p.waitForSelector('body[data-done="shop"]');
      expect(await p.evaluate(() => (document.activeElement as HTMLElement).dataset.page)).toBe('shop');
      expect(await p.locator('.trace-flow').getAttribute('class')).toContain('off');
    }));

  it('reviews a pasted page without running it, fetching for it, or sending it', () =>
    visit(async (p, sent) => {
      // The pictures further down come first, so that whatever is asked for after this was asked for by the pasted page.
      await p.evaluate(() =>
        Promise.all(
          Array.from(document.images, (i) => {
            i.loading = 'eager';
            return i.complete || new Promise((done) => i.addEventListener('load', done));
          }),
        ),
      );
      const before = sent.length;
      await p.click('[data-page="yours"]');
      await p.fill(
        '#html',
        '<html lang="en"><head><title>Mine</title><script>parent.document.title="ran"</script></head><body><h1>Mine</h1><img src="https://example.org/a.png"><script src="https://example.org/a.js"></script><img src=x onerror="parent.document.title=\'ran\'"></body></html>',
      );
      await p.click('.go');
      await p.waitForSelector('body[data-done="yours"]');
      expect(await p.title()).not.toBe('ran');
      expect(sent.slice(before)).toEqual([]);
      expect(asked).not.toContain('/x');
      expect(await p.locator('#agreed').innerText()).toContain('An image with nothing said about it');
      expect(await p.locator('#agreed').textContent()).toContain('3 files from elsewhere');
    }));

  it('takes out the hints that would open a connection', () => {
    const html = locked(
      '<html><head><link rel="preconnect" href="https://a.example"><link href="//b.example" rel=dns-prefetch><link rel="stylesheet" href="c.css"></head><body>Hi</body></html>',
    );
    expect(html).not.toMatch(/a\.example|b\.example/);
    expect(html).toMatch(/<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'/);
    expect(outside(html)).toBe(1);
  });

  it.each(['dark', 'reduce'] as const)('works for someone who asked for %s', (what) =>
    visit(
      async (p) => {
        expect(await p.locator('.finding').count()).toBeGreaterThan(10);
      },
      what === 'dark' ? { colorScheme: 'dark' } : { reducedMotion: 'reduce' },
    ),
  );
  it('shows pictures of the studio to someone who asked for less motion', () =>
    visit(
      async (p) => {
        expect(await p.locator('#studio').isVisible()).toBe(false);
        for (const s of await p.locator('.still').all()) {
          await s.scrollIntoViewIfNeeded();
          await expect.poll(() => s.evaluate((e) => (e as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        }
      },
      { reducedMotion: 'reduce' },
    ));

  it('asks for no file that is not there', () => expect(asked.filter((a) => a !== '/favicon.ico')).toEqual([]));
});

describe('the report', () => {
  it('passes the review too, asks for nothing, and shows every finding', async () => {
    const r = await crit({ page: 'site/examples/shop.html', memory: null, shot: true, browser: await browser() });
    const html = await report(r);
    expect(html).not.toMatch(/(?:src|href)="(?!data:|https:\/\/(?:www\.w3\.org|html\.spec\.whatwg\.org))/);
    const again = await crit({ page: html, memory: null, browser: await browser() });
    expect(broke(again)).toEqual([]);
    expect(heavy(again)).toEqual([]);
    for (const f of r.findings) expect(html).toContain(`data-id="${f.id}"`);
  });
});

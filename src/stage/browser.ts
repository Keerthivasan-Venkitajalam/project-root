// The page in a real browser: the Edge or Chrome that is already on the computer.
// It is opened, read, and closed. Nothing is typed and no form is sent. Buttons are pressed only when asked for.

import { type Browser, type CDPSession, chromium, type Page } from 'playwright-core';
import { readPng } from '../png.ts';
import { pageScript } from './page-script.ts';
import { DESK, type Held, type Stage, turnstile } from './types.ts';

export interface Open {
  /** Address of the page. */
  url?: string;
  /** Or the page itself. */
  html?: string;
  channel?: string;
  timeout?: number;
}

export async function launch(channel?: string): Promise<Browser> {
  const executablePath = process.env.CRITWALL_BROWSER;
  if (executablePath) return chromium.launch({ executablePath });
  const tried: string[] = [];
  for (const c of channel ? [channel] : ['chrome', 'msedge', 'chromium']) {
    try {
      return await chromium.launch({ channel: c });
    } catch (e) {
      tried.push(`${c}: ${String((e as Error).message).split('\n')[0]}`);
    }
  }
  throw new Error(`No browser found. Install Chrome or Edge, or set CRITWALL_BROWSER to the path of one.\n${tried.join('\n')}`);
}

/** Longer pages are measured up to here, and the review says so. */
export const TALLEST = 12_000;

/** Longest wait for things that are still fading in. */
const FADES = 4000;

/**
 * Goes down the page once and back, so that what appears on the way has appeared, and lets every movement that ends come to
 * its end. Text measured halfway through a fade looks paler than anybody will ever read it.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    async ([tallest, most]) => {
      const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const until = performance.now() + most;
      const end = Math.min(document.documentElement.scrollHeight, tallest);
      for (let y = innerHeight; y < end && performance.now() < until; y += innerHeight) {
        scrollTo({ left: 0, top: y, behavior: 'instant' });
        await pause(60);
      }
      scrollTo({ left: 0, top: 0, behavior: 'instant' });
      await pause(60);
      const ends = (a: Animation) => a.playState === 'running' && Number.isFinite(Number(a.effect?.getComputedTiming().endTime));
      while (document.getAnimations().some(ends) && performance.now() < until) await pause(50);
    },
    [TALLEST, FADES] as const,
  );
}

export async function openStage(browser: Browser, open: Open, sealed = false): Promise<Stage & { page: Page }> {
  const context = await browser.newContext({
    viewport: DESK,
    bypassCSP: true,
    acceptDownloads: false,
    serviceWorkers: 'block',
    reducedMotion: 'no-preference',
    colorScheme: 'light',
  });
  // A copy whose buttons get pressed has no live connection either: a WebSocket opens and reaches nobody.
  if (sealed) await context.routeWebSocket(/.*/, () => undefined);
  const page = await context.newPage();
  page.on('dialog', (d) => void d.dismiss().catch(() => undefined));
  const tried: string[] = [];
  context.on('page', (p) => {
    if (p === page) return;
    tried.push('opened a window');
    void p.close().catch(() => undefined);
  });
  const timeout = open.timeout ?? 30_000;
  let status = 0;
  try {
    if (open.html !== undefined) await page.setContent(open.html, { waitUntil: 'load', timeout });
    else {
      page.on('response', (r) => {
        if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) status = r.status();
      });
      await page.goto(open.url!, { waitUntil: 'load', timeout });
    }
    // Some pages send you on by themselves, to a language or a new address. The one they end on is reviewed.
    for (let moves = 0; ; moves++)
      try {
        await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
        await page.evaluate(() => Promise.race([document.fonts.ready.then(() => 0), new Promise((r) => setTimeout(r, 3000))]));
        break;
      } catch (e) {
        if (!/context was destroyed|navigat/i.test(String(e))) throw e;
        if (moves === 3) throw new Error('The page keeps sending the browser somewhere else, so there is nothing to hold on to');
        await page.waitForLoadState('load', { timeout });
      }
    await settle(page);
    if (page.url().startsWith('chrome-error:')) throw new Error('The page sent the browser to an address that does not answer');
    if (status >= 400) throw new Error(`${page.url()} answered ${status}, so there is no page to review`);
    // From here on the page stays where it is, and nothing leaves it.
    await context.route('**/*', (route) => {
      const q = route.request();
      // A new window's first request has no frame to ask about yet. It is closed anyway.
      let leaves = false;
      try {
        leaves = q.isNavigationRequest() && q.frame() === page.mainFrame();
      } catch {}
      return leaves || q.method() !== 'GET' ? route.abort('aborted') : route.continue();
    });
    await page.evaluate(await pageScript());
    await page.evaluate(() => (globalThis as unknown as { __critwall: (n: string, a: unknown[]) => void }).__critwall('sheet', ['steady', true]));
  } catch (e) {
    await context.close();
    throw e;
  }
  const cdp: CDPSession = await context.newCDPSession(page);
  await cdp.send('Accessibility.enable');
  // The page says so itself when it starts to leave. The network hears of it later, on a busy computer only after
  // the next key, and then the wrong element would get the blame.
  await cdp.send('Page.enable');
  const main = (await cdp.send('Page.getFrameTree')).frameTree.frame.id;
  cdp.on('Page.frameRequestedNavigation', (e) => {
    if (e.frameId === main) tried.push(e.reason.startsWith('formSubmission') ? 'sent the form' : 'went to another page');
  });

  const objectOf = async (selector: string): Promise<string | undefined> => {
    // Elements inside a shadow root have a selector in two parts, which only our own checks can follow.
    if (selector.includes(' >> ')) return undefined;
    const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)})` });
    return exceptionDetails ? undefined : result.objectId;
  };
  const held: Required<Held> = {
    probe: (name, ...args) =>
      page.evaluate(([n, a]) => (globalThis as unknown as { __critwall: (n: unknown, a: unknown) => never }).__critwall(n, a), [name, args] as const),
    press: (key) => page.keyboard.press(key),
    hover: async (selector) => {
      if (selector === null) return void (await page.mouse.move(0, 0));
      await page
        .locator(selector.replaceAll(' >> ', ' '))
        .first()
        .hover({ timeout: 2000 })
        .catch(() => undefined);
    },
    wait: (ms) => page.waitForTimeout(ms),
    tried: async () => {
      // A form is sent a moment after the script that asks for it. Asked on the same line, the answer comes after the notice.
      await cdp.send('Runtime.evaluate', { expression: 'new Promise((r) => setTimeout(() => setTimeout(r, 0), 0))', awaitPromise: true });
      return [...tried.splice(0), ...((await held.probe('windows')) ? ['opened a window'] : [])];
    },
    view: async (b) => {
      const { width, height } = page.viewportSize()!;
      const x = Math.max(0, Math.floor(b.x));
      const y = Math.max(0, Math.floor(b.y));
      const w = Math.min(width, Math.ceil(b.x + b.w)) - x;
      const h = Math.min(height, Math.ceil(b.y + b.h)) - y;
      if (w < 1 || h < 1) return { w: 0, h: 0, data: new Uint8Array() };
      return readPng(await page.screenshot({ clip: { x, y, width: w, height: h }, animations: 'disabled' }));
    },
    whole: async () => {
      const { height, width } = await held.probe('page');
      return readPng(
        await page.screenshot({
          fullPage: true,
          clip: { x: 0, y: 0, width: Math.max(1, width), height: Math.max(1, Math.min(height, TALLEST)) },
          animations: 'disabled',
        }),
      );
    },
    listens: async (selector) => {
      const own: string[] = [];
      const around: string[] = [];
      const objectId = await objectOf(selector);
      if (!objectId) return { own, around };
      own.push(...(await cdp.send('DOMDebugger.getEventListeners', { objectId })).listeners.map((l) => l.type));
      const up = await cdp.send('Runtime.callFunctionOn', {
        objectId,
        functionDeclaration: 'function(){const a=[];for(let e=this.parentNode;e;e=e.parentNode)a.push(e);a.push(window);return a}',
      });
      const list = await cdp.send('Runtime.getProperties', { objectId: up.result.objectId!, ownProperties: true });
      for (const p of list.result)
        if (p.value?.objectId && /^\d+$/.test(p.name))
          around.push(...(await cdp.send('DOMDebugger.getEventListeners', { objectId: p.value.objectId })).listeners.map((l) => l.type));
      return { own, around };
    },
    spoken: async (selector) => {
      const objectId = await objectOf(selector);
      if (!objectId) return null;
      const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false });
      const n = nodes[0];
      return !n || n.ignored ? null : { role: String(n.role?.value ?? ''), name: String(n.name?.value ?? '').trim() };
    },
  };
  const pass = turnstile();
  return {
    how: 'browser',
    page,
    at: (state, work) =>
      pass(async () => {
        const size = { width: state.width ?? DESK.width, height: state.height ?? DESK.height };
        const other = size.width !== DESK.width || size.height !== DESK.height;
        try {
          if (other) await page.setViewportSize(size);
          if (state.still) await page.emulateMedia({ reducedMotion: 'reduce' });
          if (state.sheet) await held.probe('sheet', state.sheet, true);
          if (other || state.sheet || state.still) await page.waitForTimeout(150);
          return await work(held);
        } finally {
          if (state.sheet) await held.probe('sheet', state.sheet, false);
          if (state.still) await page.emulateMedia({ reducedMotion: 'no-preference' });
          if (other) {
            await page.setViewportSize(DESK);
            await page.waitForTimeout(100);
          }
          await page.evaluate(() => window.scrollTo({ left: 0, top: 0, behavior: 'instant' }));
        }
      }),
    close: () => context.close(),
    again: () => openStage(browser, open, true),
  };
}

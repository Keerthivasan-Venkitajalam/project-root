// One review from start to finish: open the page, let the four look, compare with last time.

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Browser } from 'playwright-core';
import { review } from './coordinator.ts';
import { judge } from './judge.ts';
import { remember } from './memory.ts';
import { draw } from './png.ts';
import { launch, openStage, TALLEST } from './stage/browser.ts';
import type { Review, ReviewerId } from './types.ts';

declare const __VERSION__: string | undefined;
export const VERSION = typeof __VERSION__ === 'undefined' ? 'dev' : __VERSION__;

export interface Ask {
  /** An address, a path to an HTML file, or HTML itself. */
  page: string;
  only?: ReviewerId[];
  /** Press the buttons that are safe to press. */
  interact?: boolean;
  /** A local model that judges whether words fit what they stand for. */
  model?: { name: string; endpoint?: string };
  /** Folder for the memory, or null to keep nothing. */
  memory: string | null;
  channel?: string;
  /** Also take a picture of the whole page. */
  shot?: boolean;
  browser?: Browser;
}

export function target(page: string): { url: string } | { html: string } {
  if (/^\s*</.test(page)) return { html: page };
  if (/^(https?|file):\/\//i.test(page)) return { url: page };
  if (/^[a-z][a-z0-9+.-]*:/i.test(page) && !/^[a-z]:[\\/]/i.test(page) && !/^localhost:\d/i.test(page))
    throw new Error(`Only http, https and file addresses can be reviewed, not ${page.split(':')[0]}:`);
  if (existsSync(page)) return { url: pathToFileURL(resolve(page)).href };
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(page)) return { url: `http://${page}` };
  if (/^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?([/?#]|$)/i.test(page) && !/^[^/]+\.html?$/i.test(page)) return { url: `https://${page}` };
  throw new Error(`There is no file called ${page}`);
}

export async function crit(ask: Ask): Promise<Review> {
  const open = target(ask.page);
  const browser = ask.browser ?? (await launch(ask.channel));
  try {
    const stage = await openStage(browser, open);
    try {
      const shot = ask.shot
        ? await stage.at({}, async (p) => {
            const { width, height } = await p.probe('page');
            const h = Math.min(height, TALLEST);
            const jpg = await stage.page.screenshot({
              type: 'jpeg',
              quality: 72,
              fullPage: true,
              clip: { x: 0, y: 0, width, height: h },
              animations: 'disabled',
            });
            return { src: `data:image/jpeg;base64,${jpg.toString('base64')}`, w: width, h };
          })
        : undefined;
      const r = await review(stage, {
        version: VERSION,
        draw,
        ...(ask.only?.length ? { only: ask.only } : {}),
        ...(ask.interact ? { interact: true } : {}),
        ...(ask.model
          ? {
              judge: judge({
                model: ask.model.name,
                endpoint: ask.model.endpoint ?? 'http://localhost:11434/v1',
                draw,
                ...(process.env.CRITWALL_KEY ? { key: process.env.CRITWALL_KEY } : {}),
              }),
            }
          : {}),
      });
      if (shot) r.shot = shot;
      if (ask.memory && !('html' in open) && !ask.only?.length) {
        const since = remember(r, ask.memory);
        if (since) r.since = since;
      }
      return r;
    } finally {
      await stage.close();
    }
  } finally {
    if (!ask.browser) await browser.close();
  }
}

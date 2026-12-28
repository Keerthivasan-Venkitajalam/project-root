// The page in a frame of another page, for the website. Scripts in it do not run, and it can fetch nothing.
// The checks are the same. What a page cannot do to another page (press keys, read pixels) is left out, and the review says so.

import { PROBES } from '../page/index.ts';
import type { Win } from '../page/dom.ts';
import { DESK, type Held, type Stage, turnstile } from './types.ts';

const LOCK = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:"><meta http-equiv="x-dns-prefetch-control" content="off">`;
/** Hints that open a connection before anything is fetched. The policy above does not cover them. */
const HINTS = /<link\b[^>]*\brel\s*=\s*["']?[^"'>]*\b(?:preconnect|dns-prefetch|prefetch|prerender|preload|modulepreload)\b[^>]*>/gi;

/** The page with a lock on it: nothing outside is fetched, so nothing about it leaves this computer. */
export function locked(page: string): string {
  const html = page.replace(HINTS, '');
  const head = /<head[^>]*>/i.exec(html);
  if (head) return html.slice(0, head.index + head[0].length) + LOCK + html.slice(head.index + head[0].length);
  const start = /^\s*(<!doctype[^>]*>)?\s*(<html[^>]*>)?/i.exec(html)![0];
  return start + LOCK + html.slice(start.length);
}

/** Files the page asks for that were not fetched. */
export const outside = (html: string): number =>
  (html.match(/<(?:link|script|img|iframe|video|audio|source)\b[^>]*\b(?:src|href)\s*=\s*["']?(?!data:|#)[^"'\s>]+/gi) ?? []).filter(
    (t) => !/^<link\b/i.test(t) || /stylesheet/i.test(t),
  ).length;

export function openFrame(doc: Document, html: string): Promise<Stage & { frame: HTMLIFrameElement }> {
  const frame = doc.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  frame.title = 'The page being measured';
  frame.tabIndex = -1;
  frame.style.cssText = `position:absolute;left:-20000px;top:0;width:${DESK.width}px;height:${DESK.height}px;border:0`;
  return new Promise((done, fail) => {
    frame.onload = () => {
      const win = frame.contentWindow as Win | null;
      if (!win?.document?.body) {
        fail(new Error('This browser does not let the page look into its own frame'));
        return;
      }
      PROBES.sheet(win, 'steady', true);
      const held: Held = {
        probe: async (name, ...args) => {
          const was = doc.activeElement as HTMLElement | null;
          const out = (PROBES[name] as (win: Win, ...a: unknown[]) => never)(win, ...args);
          // Looking at focus inside the frame must not take it from the person outside.
          if (doc.activeElement === frame) was?.focus({ preventScroll: true });
          return out;
        },
      };
      const pass = turnstile();
      done({
        how: 'frame',
        frame,
        at: (state, work) =>
          pass(async () => {
            frame.style.width = `${state.width ?? DESK.width}px`;
            frame.style.height = `${state.height ?? DESK.height}px`;
            if (state.sheet) PROBES.sheet(win, state.sheet, true);
            await new Promise((r) => setTimeout(r, 20)); // lets the page outside draw
            try {
              return await work(held);
            } finally {
              if (state.sheet) PROBES.sheet(win, state.sheet, false);
              frame.style.width = `${DESK.width}px`;
              frame.style.height = `${DESK.height}px`;
            }
          }),
        close: async () => frame.remove(),
      });
    };
    frame.srcdoc = locked(html);
    doc.body.append(frame);
  });
}

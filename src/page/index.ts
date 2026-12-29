// The one door into the page. The browser stage puts this file in the page; the website calls it on a frame.

import { access } from './access.ts';
import { find, rectOf, squash, walk, type Win } from './dom.ts';
import { flow, tabbable } from './flow.ts';
import { look } from './look.ts';
import { meanings } from './meaning.ts';
import { dialogs, focusAt, focusOn, focusTrigger, menus, messages, openers, forms, reading, unheard, shownIn, watch } from './open.ts';
import { bigger, bring, colourAlone, cutText, focusLooks, motion, mouseOnly, order, pointers, push, reflow, stop, tabstops, targets, texts } from './use.ts';

/** Letter, word, line and paragraph spacing from WCAG 1.4.12. */
const SPACING = '*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}';
const NO_WORDS =
  '*,*::before,*::after,*::placeholder{-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important}svg text,svg text *{fill:transparent!important;stroke:transparent!important}';
/** Scrolling and changes of state happen at once, so nothing is measured half way. */
const STEADY = '*,*::before,*::after{scroll-behavior:auto!important;transition:none!important}';
const SHEETS = { spacing: SPACING, 'no-words': NO_WORDS, steady: STEADY } as const;

export const PROBES = {
  look,
  flow,
  access,
  texts,
  targets,
  reflow,
  cutText,
  colourAlone,
  motion,
  mouseOnly,
  order,
  stop,
  focusLooks,
  pointers,
  push,
  bigger,
  tabstops,
  bring,
  meanings,
  openers,
  forms,
  reading,
  unheard,
  dialogs,
  focusAt,
  focusOn,
  menus,
  shownIn,
  focusTrigger,
  watch,
  messages,
  /** Takes focus away for a picture without it, and gives it back, so that the next key goes where it should. */
  focus: (win: Win, on: boolean) => {
    const w = win as Win & { __critwallWas?: HTMLElement | null };
    if (on) w.__critwallWas?.focus({ preventScroll: true });
    else {
      w.__critwallWas = win.document.activeElement as HTMLElement | null;
      w.__critwallWas?.blur?.();
    }
  },
  /** The next Tab starts from the top of the page, as it does for someone who has just arrived. */
  start: (win: Win) => {
    const s = win.document.createElement('span');
    s.tabIndex = -1;
    win.document.body.prepend(s);
    s.focus({ preventScroll: true });
    s.remove();
  },
  /** Counts the windows a script asks for, in place of opening them. Returns how many since the last call. */
  windows: (win: Win): number => {
    const w = win as Win & { __critwallOpened?: number };
    const n = w.__critwallOpened ?? 0;
    if (w.__critwallOpened === undefined)
      win.open = () => {
        w.__critwallOpened = (w.__critwallOpened ?? 0) + 1;
        return null;
      };
    w.__critwallOpened = 0;
    return n;
  },
  /** Puts a stylesheet on the page for one measurement, or takes it off again. */
  sheet: (win: Win, which: keyof typeof SHEETS, on: boolean) => {
    const id = `critwall-${which}`;
    win.document.getElementById(id)?.remove();
    if (!on) return;
    const s = win.document.createElement('style');
    s.id = id;
    s.textContent = SHEETS[which];
    win.document.documentElement.append(s);
  },
  /** Where these are in the page as it stands now. */
  where: (win: Win, selectors: readonly string[]) =>
    selectors.map((x) => {
      const el = find(win, x);
      return el?.getClientRects().length ? rectOf(win, el) : null;
    }),
  page: (win: Win) => {
    const root = win.document.documentElement;
    const all = walk(win.document);
    return {
      title: squash(win.document.title),
      url: win.location.href,
      width: root.clientWidth,
      height: Math.max(root.scrollHeight, win.document.body?.scrollHeight ?? 0),
      words: squash(win.document.body?.innerText).length,
      elements: all.length,
      controls: all.filter((e) => tabbable(win, e)).length,
      frames: win.document.querySelectorAll('iframe').length,
    };
  },
};
export type Probes = typeof PROBES;
export type ProbeName = keyof Probes;

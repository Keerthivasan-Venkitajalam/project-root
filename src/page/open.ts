// What opening things is like: the buttons that may safely be pressed, the dialogs they open, the menus that only
// a mouse can open, and the messages that leave before they can be read.

import type { Place } from '../types.ts';
import { css, find, isControl, isOff, name, place, seen, squash, tag, up, walk, type Win, within } from './dom.ts';
import { tabbable } from './flow.ts';

/** A button whose name says it spends, sends, removes or agrees is never pressed. */
const RISKY =
  /delete|remove|destroy|erase|pay\b|buy|purchase|checkout|order|sign ?out|log ?out|send|submit|post\b|publish|accept|agree|allow|subscribe|confirm|cancel|reset|clear|download|print|share|deactivate|install|upload|apply|save|add to/i;
const MOST = 10;

/** Buttons that are safe to press: no links, nothing inside a form, nothing whose name sounds like an action on real things. */
export function openers(win: Win): Place[] {
  return walk(win.document)
    .filter((el) => {
      if (!(tag(el) === 'button' || el.getAttribute('role') === 'button' || (tag(el) === 'input' && (el as HTMLInputElement).type === 'button'))) return false;
      if (tag(el) === 'a' && el.hasAttribute('href')) return false;
      if (within(el, (e) => tag(e) === 'form') || isOff(el) || !seen(win, el) || !tabbable(win, el)) return false;
      return !RISKY.test(`${name(win, el)} ${squash(el.textContent)}`);
    })
    .slice(0, MOST)
    .map((el) => place(win, el));
}

export interface Dialog {
  place: Place;
  /** The rest of the page is meant to be out of reach. */
  modal: boolean;
}
export function dialogs(win: Win): Dialog[] {
  return walk(win.document)
    .filter(
      (el) =>
        (tag(el) === 'dialog' || ['dialog', 'alertdialog'].includes(el.getAttribute('role') ?? '') || el.getAttribute('aria-modal') === 'true') &&
        seen(win, el),
    )
    .map((el) => ({ place: place(win, el), modal: el.getAttribute('aria-modal') === 'true' || (tag(el) === 'dialog' && el.matches(':modal')) }));
}

const active = (win: Win): Element | null => {
  let el = win.document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return !el || el === win.document.body || el === win.document.documentElement ? null : el;
};
/** Where focus is: inside this element, somewhere else on the page, or nowhere. */
export function focusAt(win: Win, selector: string): 'inside' | 'outside' | 'nowhere' {
  const box = find(win, selector);
  const el = active(win);
  if (!el) return 'nowhere';
  return box && within(el, (e) => e === box) ? 'inside' : 'outside';
}
export function focusOn(win: Win, selector: string): boolean {
  const el = find(win, selector) as HTMLElement | null;
  el?.focus({ preventScroll: false });
  return Boolean(el) && active(win) === el;
}

export interface Menu {
  /** What a mouse rests on. */
  trigger: Place;
  /** What appears, and is not there before. */
  list: string;
}
/** Lists of links or buttons that are in the page but not shown, next to something that is. */
export function menus(win: Win): Menu[] {
  const out: Menu[] = [];
  for (const el of walk(win.document)) {
    if (out.length >= 6) break;
    const parent = up(el);
    if (!parent || seen(win, el) || !seen(win, parent) || tag(el) === 'dialog' || el.getAttribute('role') === 'dialog') continue;
    const inside = walk(el).filter(isControl);
    if (inside.length < 2 || out.some((m) => find(win, m.list)?.contains(el))) continue;
    out.push({ trigger: place(win, parent), list: place(win, el).selector });
  }
  return out;
}
/** How many controls of a list are shown now and can take focus. */
export function shownIn(win: Win, list: string): number {
  const el = find(win, list);
  return el ? walk(el).filter((c) => isControl(c) && seen(win, c)).length : 0;
}
/** Puts focus on the first control of a trigger that is not part of the list itself, and says whether it is a link. */
export function focusTrigger(win: Win, trigger: string, list: string): 'link' | 'control' | null {
  const box = find(win, trigger);
  const hidden = find(win, list);
  if (!box) return null;
  const first = [box, ...walk(box)].find((c) => !hidden?.contains(c) && tabbable(win, c)) as HTMLElement | undefined;
  first?.focus({ preventScroll: false });
  return first && active(win) === first ? (tag(first) === 'a' ? 'link' : 'control') : null;
}

export interface Gone {
  place: Place;
  /** How long it could be seen. */
  ms: number;
}
type Watched = Win & { __critwallSaid?: { gone: Gone[]; here: Map<Element, { since: number; place: Place }> } };
const SAYS = '[role=alert],[role=status],[aria-live]:not([aria-live=off]),[class*=toast i],[class*=snackbar i]';

/** Starts to keep the time of every message that appears from now on. */
export function watch(win: Win): void {
  const w = win as Watched;
  const already = new Set(Array.from(win.document.querySelectorAll(SAYS)).filter((el) => seen(win, el) && squash(el.textContent)));
  const said: NonNullable<Watched['__critwallSaid']> = { gone: [], here: new Map() };
  w.__critwallSaid = said;
  const look = () => {
    const now = win.performance.now();
    const shown = new Set(Array.from(win.document.querySelectorAll(SAYS)).filter((el) => !already.has(el) && seen(win, el) && squash(el.textContent)));
    for (const el of shown) if (!said.here.has(el)) said.here.set(el, { since: now, place: place(win, el) });
    for (const [el, m] of said.here)
      if (!shown.has(el)) {
        said.gone.push({ place: m.place, ms: Math.round(now - m.since) });
        said.here.delete(el);
      }
  };
  new win.MutationObserver(look).observe(win.document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  win.setInterval(look, 100);
}
/** Messages that have left, and how many are still on screen. */
export function messages(win: Win): { gone: Gone[]; here: number } {
  const said = (win as Watched).__critwallSaid;
  return { gone: said?.gone ?? [], here: said?.here.size ?? 0 };
}

/** Forms that can be tried empty: nothing to do with a password, a file or money, and something that has to be filled in. */
export function forms(win: Win): { form: string; button: Place }[] {
  return walk(win.document)
    .filter((el) => tag(el) === 'form' && seen(win, el))
    .flatMap((form) => {
      const inside = walk(form);
      if (inside.some((e) => e.matches('input[type=password],input[type=file],[autocomplete^="cc-"]'))) return [];
      if (!inside.some((e) => e.matches('[required],[aria-required=true]')) && !form.hasAttribute('novalidate')) return [];
      const button = inside.find((e) => e.matches('button:not([type]),button[type=submit],input[type=submit]') && tabbable(win, e));
      return button ? [{ form: place(win, form).selector, button: place(win, button) }] : [];
    })
    .slice(0, 3);
}

type Read = Win & { __critwallRead?: Set<string> };
/** Elements of a form that hold words of their own and can be seen. */
const said = (win: Win, form: Element) =>
  walk(form).filter(
    (e) => Array.from(e.childNodes).some((n) => n.nodeType === 3 && squash(n.textContent)) && seen(win, e) && css(win, e).visibility === 'visible',
  );
/** Remembers what a form says before it is sent. */
export function reading(win: Win, selector: string): void {
  const form = find(win, selector);
  if (form) (win as Read).__critwallRead = new Set(said(win, form).map((e) => squash(e.textContent)));
}
/** Messages that came with sending, and that a person who cannot see the screen is never told of. */
export function unheard(win: Win, selector: string): Place[] {
  const form = find(win, selector);
  const before = (win as Read).__critwallRead;
  if (!form || !before) return [];
  const fresh = said(win, form).filter((e) => !before.has(squash(e.textContent)));
  if (!fresh.length) return [];
  const focus = active(win);
  const fields = walk(form).filter((e) => e.matches('input,select,textarea'));
  const named = new Set(
    fields.flatMap((f) => ['aria-describedby', 'aria-errormessage', 'aria-labelledby'].flatMap((a) => (f.getAttribute(a) ?? '').split(/\s+/)).filter(Boolean)),
  );
  const heard = (e: Element) =>
    within(e, (x) => named.has(x.id) || x.matches('[role=alert],[role=status],[aria-live]:not([aria-live=off]),label')) !== null ||
    (focus !== null && (e.contains(focus) || within(e, (x) => x === focus) !== null));
  // Told of one, a person knows to look. Nothing is said only when none of the new words reaches them.
  if (fresh.some(heard) || (focus?.getAttribute('aria-invalid') === 'true' && named.size)) return [];
  return fresh.slice(0, 4).map((e) => place(win, e));
}

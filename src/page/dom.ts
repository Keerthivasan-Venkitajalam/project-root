// What every check in the page needs: walking, visibility, names, and a way to point at an element.
// Nothing here uses the global window: on the website the reviewed page is in a frame.

import type { Place, Raw, Rect } from '../types.ts';

export type Win = Window & typeof globalThis;

/** Every element, open shadow roots included, in document order. */
export function walk(root: Document | ShadowRoot | Element): Element[] {
  const out: Element[] = [];
  for (const el of root.querySelectorAll('*')) {
    out.push(el);
    if (el.shadowRoot) out.push(...walk(el.shadowRoot));
  }
  return out;
}

export const tag = (el: Element) => el.localName;
export const css = (win: Win, el: Element) => win.getComputedStyle(el);
export const squash = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
export const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The parent, through shadow roots. */
export function up(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode() as ShadowRoot;
  return root.host ?? null;
}

export function within(el: Element, test: (e: Element) => boolean): Element | null {
  for (let e: Element | null = el; e; e = up(e)) if (test(e)) return e;
  return null;
}

/** Position on the whole page, not in the window. */
export function rectOf(win: Win, el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { x: r.left + win.scrollX, y: r.top + win.scrollY, w: r.width, h: r.height };
}

const NOT_DRAWN = new Set([
  'script',
  'style',
  'template',
  'noscript',
  'head',
  'meta',
  'link',
  'title',
  'option',
  'optgroup',
  'datalist',
  'source',
  'track',
  'param',
  'br',
  'wbr',
]);

/** Drawn somewhere a person can see it. Text kept only for screen readers is not. */
export function seen(win: Win, el: Element): boolean {
  if (NOT_DRAWN.has(tag(el))) return false;
  if (typeof el.checkVisibility === 'function' && !el.checkVisibility()) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  if (r.right + win.scrollX <= 0 || r.bottom + win.scrollY <= 0) return false;
  for (let e: Element | null = el; e; e = up(e)) {
    const s = css(win, e);
    if (Number.parseFloat(s.opacity) < 0.05) return false;
    if (e === el && s.visibility !== 'visible') return false;
    if (s.position === 'absolute' && /^rect\((0|1)px,? (0|1)px,? (0|1)px,? (0|1)px\)$/.test(s.clip)) return false;
    if (/^inset\((50|100)%/.test(s.clipPath)) return false;
    if (e !== el && s.overflow !== 'visible') {
      const p = e.getBoundingClientRect();
      if (p.width < 2 || p.height < 2) return false;
    }
  }
  return true;
}

/** Kept away from a screen reader. */
export function silent(win: Win, el: Element): boolean {
  if (css(win, el).visibility !== 'visible') return true;
  return within(el, (e) => e.getAttribute('aria-hidden') === 'true' || e.hasAttribute('inert') || css(win, e).display === 'none') !== null;
}

export const ownText = (el: Element) =>
  squash(
    Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.nodeValue)
      .join(' '),
  );

const IMPLICIT: Record<string, string> = {
  button: 'button',
  summary: 'button',
  select: 'combobox',
  textarea: 'textbox',
  option: 'option',
  img: 'img',
  nav: 'navigation',
  main: 'main',
  aside: 'complementary',
  table: 'table',
  ul: 'list',
  ol: 'list',
  li: 'listitem',
  dialog: 'dialog',
  progress: 'progressbar',
  meter: 'meter',
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  h5: 'heading',
  h6: 'heading',
  iframe: 'iframe',
  fieldset: 'group',
  hr: 'separator',
};
const INPUT: Record<string, string> = {
  button: 'button',
  submit: 'button',
  reset: 'button',
  image: 'button',
  checkbox: 'checkbox',
  radio: 'radio',
  range: 'slider',
  number: 'spinbutton',
  search: 'searchbox',
  hidden: '',
};

export function role(el: Element): string {
  const own = squash(el.getAttribute('role')).split(' ')[0]!.toLowerCase();
  if (own) return own;
  const t = tag(el);
  if (t === 'a' || t === 'area') return el.hasAttribute('href') ? 'link' : '';
  if (t === 'input') return INPUT[(el as HTMLInputElement).type] ?? 'textbox';
  if (t === 'header' || t === 'footer')
    return within(up(el) ?? el, (e) => ['article', 'aside', 'main', 'nav', 'section'].includes(tag(e))) ? '' : t === 'header' ? 'banner' : 'contentinfo';
  return IMPLICIT[t] ?? '';
}

const FROM_CONTENT = new Set([
  'button',
  'link',
  'heading',
  'checkbox',
  'radio',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'switch',
  'tab',
  'treeitem',
  'cell',
  'gridcell',
  'columnheader',
  'rowheader',
  'row',
  'tooltip',
]);

function byId(el: Element, id: string): Element | null {
  const root = el.getRootNode() as Document | ShadowRoot;
  return typeof root.getElementById === 'function' ? root.getElementById(id) : null;
}

function contentName(win: Win, el: Element, deep: number): string {
  let out = '';
  const nodes = el.shadowRoot
    ? el.shadowRoot.childNodes
    : tag(el) === 'slot' && (el as HTMLSlotElement).assignedNodes().length
      ? (el as HTMLSlotElement).assignedNodes()
      : el.childNodes;
  for (const n of nodes) {
    if (n.nodeType === 3) out += n.nodeValue;
    else if (n.nodeType === 1) {
      const e = n as Element;
      const s = css(win, e);
      if (e.getAttribute('aria-hidden') === 'true' || s.display === 'none' || s.visibility === 'hidden' || ['script', 'style'].includes(tag(e))) continue;
      const inner = name(win, e, deep + 1) || (deep < 12 ? contentName(win, e, deep + 1) : '');
      out += s.display.startsWith('inline') ? inner : ` ${inner} `;
    }
  }
  return out;
}

/** The accessible name: what a screen reader calls it. A shortened form of the W3C computation. */
export function name(win: Win, el: Element, deep = 0): string {
  if (deep < 2) {
    const ids = squash(el.getAttribute('aria-labelledby')).split(' ').filter(Boolean);
    const said = squash(
      ids
        .map((id) => byId(el, id))
        .map((e) => (e ? squash(e.getAttribute('aria-label')) || name(win, e, 2) || squash(contentName(win, e, 2)) || squash(e.textContent) : ''))
        .join(' '),
    );
    if (said) return said;
  }
  const label = squash(el.getAttribute('aria-label'));
  if (label) return label;
  const t = tag(el);
  const r = role(el);
  if (t === 'img' || t === 'area' || (t === 'input' && (el as HTMLInputElement).type === 'image')) {
    const alt = squash(el.getAttribute('alt'));
    if (alt) return alt;
  }
  if (t === 'input' && ['button', 'submit', 'reset'].includes((el as HTMLInputElement).type)) {
    const v = squash((el as HTMLInputElement).value);
    if (v) return v;
    if ((el as HTMLInputElement).type !== 'button') return (el as HTMLInputElement).type === 'submit' ? 'Submit' : 'Reset';
  } else if (deep === 0 && 'labels' in el) {
    const l = Array.from((el as HTMLInputElement).labels ?? []);
    const said = squash(l.map((e) => contentName(win, e, 2)).join(' '));
    if (said) return said;
  }
  if (t === 'svg') {
    const own = squash(Array.from(el.children).find((c) => c.localName === 'title')?.textContent);
    if (own) return own;
  }
  const kid = { fieldset: 'legend', table: 'caption', figure: 'figcaption' }[t];
  if (kid) {
    const said = squash(Array.from(el.children).find((c) => c.localName === kid)?.textContent);
    if (said) return said;
  }
  if (FROM_CONTENT.has(r)) {
    const said = squash(contentName(win, el, deep + 1));
    if (said) return said;
  }
  return squash(el.getAttribute('title')) || (['input', 'textarea'].includes(t) ? squash(el.getAttribute('placeholder')) : '');
}

const esc = (win: Win, s: string) => win.CSS.escape(s);

/** The shortest path that finds this element and no other. */
export function selector(win: Win, el: Element): string {
  const root = el.getRootNode() as Document | ShadowRoot;
  const inRoot = (): string => {
    const parts: string[] = [];
    for (let e: Element | null = el; e; e = e.parentElement) {
      if (e.id && root.querySelectorAll(`#${esc(win, e.id)}`).length === 1) {
        parts.unshift(`#${esc(win, e.id)}`);
        return parts.join(' > ');
      }
      const t = esc(win, tag(e));
      const same = e.parentElement ? Array.from(e.parentElement.children).filter((c) => c.localName === e!.localName) : [e];
      parts.unshift(same.length > 1 ? `${t}:nth-of-type(${same.indexOf(e) + 1})` : t);
      const path = parts.join(' > ');
      if (parts.length > 1 && root.querySelectorAll(path).length === 1) return path;
    }
    return parts.join(' > ');
  };
  const own = inRoot();
  const host = (root as ShadowRoot).host;
  return host ? `${selector(win, host)} >> ${own}` : own;
}

/** Finds what selector() described, through shadow roots. */
export function find(win: Win, path: string): Element | null {
  let root: Document | ShadowRoot | null = win.document;
  let el: Element | null = null;
  for (const part of path.split(' >> ')) {
    el = root?.querySelector(part) ?? null;
    root = el?.shadowRoot ?? null;
  }
  return el;
}

export function place(win: Win, el: Element, value?: string): Place {
  const shell = (el.cloneNode(false) as Element).outerHTML;
  const text = squash((el as HTMLElement).innerText ?? el.textContent) || name(win, el);
  return {
    selector: selector(win, el),
    html: cut(shell.replace(/(src|href|srcset|d|style)="([^"]{60})[^"]*"/g, '$1="$2…"'), 220),
    text: cut(text, 90),
    rect: rectOf(win, el),
    ...(value === undefined ? {} : { value }),
  };
}

export type Partly = Omit<Raw, 'place' | 'rule' | 'group'> & { group?: string; value?: string };
/** Writes one finding down. Without a group of its own, the element's words are the group. */
export function raw(win: Win, rule: string, el: Element, f: Partly): Raw {
  const { group, value, ...rest } = f;
  const p = place(win, el, value);
  return { rule, place: p, group: group ?? (p.text || p.selector), ...rest };
}

/** The group of things made by one piece of code: forty dots of one board are one fault, not forty. */
export const alike = (el: Element): { group?: string } => (el.classList[0] ? { group: `${tag(el)}.${el.classList[0]}` } : {});

const NATIVE = 'a[href],area[href],button,input:not([type=hidden]),select,textarea,summary,iframe,audio[controls],video[controls]';
/** Can be operated: a native control, or something that says it is one. */
export function isControl(el: Element): boolean {
  if (el.matches(NATIVE)) return true;
  return ['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'combobox', 'textbox', 'slider', 'spinbutton', 'searchbox', 'option'].includes(
    squash(el.getAttribute('role')).split(' ')[0]!,
  );
}
export const isOff = (el: Element) =>
  (el as HTMLButtonElement).disabled === true ||
  el.getAttribute('aria-disabled') === 'true' ||
  within(el, (e) => tag(e) === 'fieldset' && (e as HTMLFieldSetElement).disabled) !== null;

/** Text that is drawn, one entry per element holding it, with the boxes of its lines. */
export interface TextRun {
  el: Element;
  text: string;
  lines: DOMRect[];
}
export function textRuns(win: Win): TextRun[] {
  const out: TextRun[] = [];
  const doc = win.document;
  for (const el of walk(doc)) {
    const text = ownText(el);
    if (!text || !seen(win, el)) continue;
    const lines: DOMRect[] = [];
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !squash(n.nodeValue)) continue;
      const range = doc.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) lines.push(r);
    }
    if (lines.length) out.push({ el, text, lines });
  }
  return out;
}

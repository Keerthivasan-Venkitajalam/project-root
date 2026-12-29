// The words that stand for something: picture descriptions, headings, the page title and field labels.
// Each comes with what it stands for, so that someone who can read can say whether the two fit.

import type { Place } from '../types.ts';
import { css, cut, name, place, seen, squash, tag, up, walk, type Win, within } from './dom.ts';

export interface Claim {
  kind: 'picture' | 'heading' | 'title' | 'label';
  place: Place;
  /** The words that were written. */
  words: string;
  /** What is around them or behind them. */
  about: string;
}

const MOST = 25;
const text = (el: Element | null) => squash((el as HTMLElement | null)?.innerText);
const holder = (el: Element) => {
  const box = within(el, (e) => ['p', 'li', 'td', 'figure', 'article', 'section', 'dd'].includes(tag(e)));
  return box ?? up(el);
};

/** The text that follows a heading, up to the next heading. */
function under(win: Win, all: Element[], at: number): string {
  const out: string[] = [];
  const level = Number(tag(all[at]!)[1] ?? 2);
  for (let i = at + 1; i < all.length && out.join(' ').length < 500; i++) {
    const el = all[i]!;
    if (/^h[1-6]$/.test(tag(el)) && Number(tag(el)[1]) <= level) break;
    if (all[at]!.contains(el) || !seen(win, el)) continue;
    const own = squash(Array.from(el.childNodes, (n) => (n.nodeType === 3 ? n.textContent : '')).join(' '));
    const said = own || (tag(el) === 'img' ? squash(el.getAttribute('alt')) : '') || (tag(el) === 'input' ? name(win, el) : '');
    if (said) out.push(said);
  }
  return cut(out.join(' '), 500);
}

export function meanings(win: Win): Claim[] {
  const all = walk(win.document);
  const out: Claim[] = [];
  const count = { picture: 0, heading: 0, title: 0, label: 0 };
  const add = (kind: Claim['kind'], el: Element, words: string, about: string) => {
    if (count[kind] >= MOST) return;
    count[kind]++;
    out.push({ kind, place: place(win, el), words: cut(words, 160), about: cut(about, 600) });
  };

  const title = squash(win.document.title);
  const main = win.document.querySelector('main') ?? win.document.body;
  const start = cut(text(main), 500);
  if (title && start) add('title', win.document.documentElement, title, start);

  for (const [i, el] of all.entries()) {
    // Image files only. Charts and drawings made by the page are beyond a small model: it cannot check what they claim.
    const picture = tag(el) === 'img' || (tag(el) === 'input' && (el as HTMLInputElement).type === 'image');
    if (picture) {
      const alt = squash(name(win, el) || el.getAttribute('alt'));
      const r = el.getBoundingClientRect();
      if (!seen(win, el) || r.width < 24 || r.height < 24 || css(win, el).visibility !== 'visible') continue;
      const link = within(el, (e) => tag(e) === 'a' || tag(e) === 'button');
      const beside = cut(text(holder(el)), 300);
      add(
        'picture',
        el,
        alt,
        [link ? `It is a ${tag(link) === 'a' ? `link to ${link.getAttribute('href') ?? ''}` : 'button'}.` : '', beside && `Text beside it: ${beside}`].join(
          ' ',
        ),
      );
      continue;
    }
    if (!seen(win, el)) continue;
    if (/^h[1-6]$/.test(tag(el)) || el.getAttribute('role') === 'heading') {
      const words = squash(name(win, el) || text(el));
      const body = under(win, all, i);
      if (words && body.length > 12) add('heading', el, words, body);
    } else if (['input', 'select', 'textarea'].includes(tag(el)) && !['hidden', 'submit', 'button', 'reset', 'image'].includes((el as HTMLInputElement).type)) {
      const words = squash(name(win, el));
      if (!words) continue;
      const said = ['type', 'name', 'id', 'autocomplete', 'placeholder', 'inputmode']
        .map((a) => (el.getAttribute(a) ? `${a}="${el.getAttribute(a)}"` : ''))
        .filter(Boolean)
        .join(' ');
      const options = Array.from(el.querySelectorAll('option'), (o) => squash(o.textContent)).slice(0, 8);
      const group = text(el.closest('fieldset')?.querySelector('legend') ?? null);
      add(
        'label',
        el,
        words,
        squash(`<${tag(el)} ${said}> ${options.length ? `Choices: ${options.join(', ')}.` : ''} ${group ? `In the group “${group}”.` : ''}`),
      );
    }
  }
  return out;
}

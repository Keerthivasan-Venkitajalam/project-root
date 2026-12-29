// UX flow, inside the page. Reads the page as it stands: nothing is clicked and no form is sent.

import { deltaE, lab, over, parseColour, type Rgb } from '../colour.ts';
import type { Raw } from '../types.ts';
import { cut, css, isControl, isOff, name, raw, rectOf, role, seen, selector, silent, squash, tag, up, walk, type Win, within } from './dom.ts';

/** What is painted behind an element, from its ancestors' background colours. */
export function behind(win: Win, el: Element | null): Rgb {
  const layers = [];
  for (let e = el; e; e = up(e)) {
    const c = parseColour(css(win, e).backgroundColor);
    if (c && c[3] > 0) layers.push(c);
    if (c && c[3] === 1) break;
  }
  return layers.reverse().reduce<Rgb>((under, c) => over(c, under), [255, 255, 255]);
}

const VAGUE =
  /^(click|click here|here|more|read more|learn more|more info|more information|link|this|this link|this page|continue|continue reading|details|go|info|see more|view more|find out more|download)\W*$/i;
const DESTROY = /^(delete|remove|erase|discard|reset|deactivate|clear all|close account|destroy|wipe)\b/i;

export interface Action {
  selector: string;
  words: string;
}
interface Weighed {
  el: Element;
  words: string;
  weight: number;
  key: string;
}

/** Filled buttons, by size times how far their fill stands out from what is behind them. */
function filled(win: Win, els: Element[]): Weighed[] {
  const out: Weighed[] = [];
  for (const el of els) {
    if (!isControl(el) || isOff(el) || !['button', 'link'].includes(role(el))) continue;
    const s = css(win, el);
    const bg = parseColour(s.backgroundColor);
    const words = name(win, el);
    if (!bg || bg[3] < 0.5 || !words) continue;
    const around = behind(win, up(el));
    const d = deltaE(lab(over(bg, around)), lab(around));
    if (d < 15) continue;
    const r = rectOf(win, el);
    out.push({ el, words, weight: Math.sqrt(r.w * r.h) * d, key: `${tag(el)} ${s.backgroundColor} ${s.fontSize}` });
  }
  return out.sort((a, b) => b.weight - a.weight);
}

function mainActions(win: Win, els: Element[]): { list: Raw[]; main: Element | null } {
  const inView = filled(win, els).filter((w) => rectOf(win, w.el).y < win.innerHeight);
  // Four or more of one kind are a set (cards, a toolbar, days in a calendar), not rivals for the main action.
  const alone = inView.filter((w) => inView.filter((o) => o.key === w.key).length < 4);
  const top = alone[0];
  if (!top) return { list: [], main: null };
  const goes = (w: Weighed) => (w.el as HTMLAnchorElement).href || w.words;
  const rivals = alone.filter((w) => w !== top && w.weight >= top.weight * 0.85 && w.words !== top.words && goes(w) !== goes(top));
  if (!rivals.length) return { list: [], main: top.el };
  const all = [top, ...rivals];
  return {
    main: top.el,
    list: all.map((w) =>
      raw(win, 'actions-compete', w.el, {
        measured: all.map((x) => `“${cut(x.words, 30)}” ${Math.round((x.weight / top.weight) * 100)}%`).join(', '),
        limit: 'the second at 85% of the strongest or less',
        fix: `Keep one filled button here. Draw the other${rivals.length > 1 ? 's' : ''} as an outline or a link.`,
        group: 'first view',
        value: `${Math.round((w.weight / top.weight) * 100)}%`,
      }),
    ),
  };
}

export const tabbable = (win: Win, el: Element) =>
  isControl(el) && !isOff(el) && (el as HTMLElement).tabIndex >= 0 && css(win, el).visibility === 'visible' && el.getClientRects().length > 0;

function farAction(win: Win, all: Element[], main: Element | null): Raw[] {
  if (!main) return [];
  const stops = all.filter((e) => tabbable(win, e));
  const at = stops.indexOf(main);
  if (at <= 20) return [];
  const skips = stops
    .slice(0, 5)
    .some((e) => tag(e) === 'a' && /^#./.test(e.getAttribute('href') ?? '') && win.document.getElementById(e.getAttribute('href')!.slice(1)));
  if (skips) return [];
  return [
    raw(win, 'action-far', main, {
      measured: `${at} stops before “${cut(name(win, main), 40)}”`,
      limit: '20 stops, or a link that skips them',
      fix: 'Put a “Skip to content” link first on the page.',
      group: 'main',
    }),
  ];
}

function links(win: Win, all: Element[]): Raw[] {
  const out: Raw[] = [];
  const doc = win.document;
  const byName = new Map<string, Map<string, Element[]>>();
  for (const el of all) {
    if (tag(el) !== 'a' || !el.hasAttribute('href')) continue;
    if (!seen(win, el) && !within(el, (e) => e.id !== '' && css(win, e).position === 'absolute')) continue;
    const href = el.getAttribute('href')!.trim();
    const words = name(win, el);
    const dead = (measured: string, fix: string, group = 'missing') =>
      out.push(raw(win, 'link-dead', el, { measured, limit: 'an address that exists', fix, group }));
    if (role(el) === 'link') {
      if (href === '' || href === '#') {
        if (!/\btop\b/i.test(words))
          dead(`href="${href}"`, `Give “${cut(words, 40)}” an address, or make it a <button> if it does something on this page.`, 'empty');
      } else if (/^javascript:\s*(void\(?0?\)?|;|\/\/)?;?$/i.test(href)) {
        dead(`href="${cut(href, 40)}"`, 'Make it a <button>.', 'empty');
      } else if (/^javascript:/i.test(href)) {
        out.push(
          raw(win, 'link-script', el, {
            measured: `href="${cut(href, 40)}"`,
            limit: 'an address, which can be opened in a new tab or copied',
            fix: 'Make it a <button> and attach the script to it.',
            group: 'page',
          }),
        );
      } else if (href.startsWith('#') && href !== '#top') {
        let id = href.slice(1);
        try {
          id = decodeURIComponent(id);
        } catch {
          // A stray % sign: the browser uses the text as it is, and so do we.
        }
        if (!id.startsWith('/') && !id.startsWith('!') && !doc.getElementById(id) && !doc.getElementsByName(id).length)
          dead(`nothing on the page has the id “${cut(id, 40)}”`, `Add id="${cut(id, 40)}" to the place this link means, or change the link.`);
      }
    }
    if (!words || silent(win, el)) continue;
    const bare = !/[\p{L}\p{N}]/u.test(words);
    if (bare || VAGUE.test(words) || /^(https?:\/\/|www\.)\S+$/i.test(words)) {
      const address = !bare && !VAGUE.test(words);
      out.push(
        raw(win, 'link-vague', el, {
          measured: `the link reads “${cut(words, 60)}”`,
          limit: 'words that name the destination',
          fix: address ? 'Write the name of the page instead of its address.' : 'Say what is behind the link, for example “Read the 2026 report”.',
          group: words.toLowerCase(),
          weight: bare ? 'slows' : 'look',
        }),
      );
    }
    if (
      el.getAttribute('target') === '_blank' &&
      !/\b(new|another) (tab|window)\b|external/i.test(`${words} ${el.getAttribute('title') ?? ''} ${el.getAttribute('aria-describedby') ?? ''}`)
    )
      out.push(
        raw(win, 'new-window', el, {
          measured: 'target="_blank", and the words do not say so',
          limit: 'said before it happens',
          fix: 'Add “(opens in a new tab)” to the link, or drop target="_blank".',
          group: 'page',
        }),
      );
    if (/^(#|javascript:|$)/i.test(href)) continue;
    const goes = (el as HTMLAnchorElement).href.replace(/#.*$/, '').replace(/(index\.html?|\/)$/, '');
    const key = words.toLowerCase();
    if (!byName.has(key)) byName.set(key, new Map());
    const m = byName.get(key)!;
    m.set(goes, [...(m.get(goes) ?? []), el]);
  }
  for (const [key, m] of byName) {
    if (m.size < 2 || [...m.values()].flat().some((e) => e.hasAttribute('aria-describedby'))) continue;
    const vague = VAGUE.test(key);
    out.push(
      raw(win, 'same-words', [...m.values()][0]![0]!, {
        measured: `${[...m.values()].flat().length} links read “${cut(key, 40)}” and go to ${m.size} addresses`,
        limit: 'one name for one place',
        fix: 'Add what each one is about to its words.',
        group: vague ? 'vague' : 'named',
        weight: vague ? 'slows' : 'look',
      }),
    );
  }
  return out;
}

function danger(win: Win, els: Element[]): Raw[] {
  const out: Raw[] = [];
  const skin = (e: Element) => {
    const s = css(win, e);
    return [s.backgroundColor, s.color, s.borderTopColor, s.borderTopWidth, s.fontWeight].join('|');
  };
  for (const el of els) {
    if (!['button', 'link'].includes(role(el)) || !DESTROY.test(name(win, el))) continue;
    const twin = Array.from(up(el)?.children ?? []).find(
      (o) => o !== el && ['button', 'link'].includes(role(o)) && seen(win, o) && !DESTROY.test(name(win, o)) && skin(o) === skin(el),
    );
    if (twin)
      out.push(
        raw(win, 'danger-alike', el, {
          measured: `same fill, colour and border as “${cut(name(win, twin), 40)}” beside it`,
          limit: 'a difference you can see',
          fix: `Draw “${cut(name(win, el), 40)}” differently, and keep it away from the safe one.`,
        }),
      );
  }
  return out;
}

const PURPOSE: [RegExp, string, string?][] = [
  [/\be-?mail\b/i, 'email', 'email'],
  [/\b(phone|telephone|mobile|cell)( (number|no))?\b/i, 'tel', 'tel'],
  [/\b(first|given) ?name\b/i, 'given-name'],
  [/\b(last|family) ?name\b|\bsurname\b/i, 'family-name'],
  [/\bfull ?name\b|^(your )?name\b/i, 'name'],
  [/\b(post ?code|zip( code)?|postal code)\b/i, 'postal-code'],
  [/\bstreet\b|\baddress line 1\b|^(home|street|postal|billing|delivery|shipping|your) address$/i, 'street-address'],
  [/\b(card number|credit card)\b/i, 'cc-number'],
];

function fields(win: Win, all: Element[]): Raw[] {
  const out: Raw[] = [];
  for (const el of all) {
    const t = tag(el);
    const type = (el as HTMLInputElement).type;
    if (!['input', 'select', 'textarea'].includes(t) || ['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
    const box = within(el, (e) => seen(win, e));
    if (isOff(el) || !box || (!seen(win, el) && !['checkbox', 'radio'].includes(type))) continue;
    const labels = Array.from((el as HTMLInputElement).labels ?? []);
    const pointed = squash(el.getAttribute('aria-labelledby'))
      .split(' ')
      .filter(Boolean)
      .map((id) => win.document.getElementById(id));
    const visible = [...labels, ...pointed].some((l) => l && seen(win, l) && squash((l as HTMLElement).innerText));
    const spoken = name(win, el);
    const hint = squash(el.getAttribute('placeholder'));
    const search =
      type === 'search' ||
      role(el) === 'searchbox' ||
      within(el, (e) => e.getAttribute('role') === 'search' || tag(e) === 'search') !== null ||
      /^(q|s|query|search)$/i.test(el.getAttribute('name') ?? '');
    // A list with a name shows its first choice, which says what it is for.
    if (!visible && !search && !['checkbox', 'radio'].includes(type) && !(t === 'select' && spoken)) {
      out.push(
        raw(win, 'field-label', el, {
          measured: hint
            ? `only the placeholder “${cut(hint, 40)}”, which goes when you type`
            : spoken
              ? `named “${cut(spoken, 40)}” for screen readers, nothing to see`
              : 'no label at all',
          limit: 'a label that stays in view',
          fix: `Add a <label> above the field${hint ? ` that says “${cut(hint, 40)}”` : ''}.`,
        }),
      );
    }
    if (t !== 'input' || !['text', 'email', 'tel', 'url', 'search', 'number'].includes(type) || search) continue;
    const says = `${squash(labels.map((l) => (l as HTMLElement).innerText).join(' ')) || spoken || hint}`;
    const p = PURPOSE.find(([re]) => re.test(says));
    if (!p) continue;
    const [, token, wants] = p;
    if (wants && type !== wants && el.getAttribute('inputmode') !== wants)
      out.push(
        raw(win, 'input-type', el, {
          measured: `type="${type}" on “${cut(says, 40)}”`,
          limit: `type="${wants}"`,
          fix: `Set type="${wants}", so a phone shows the right keys.`,
        }),
      );
    const has = squash(el.getAttribute('autocomplete')).toLowerCase();
    if (
      !has
        .split(' ')
        .some(
          (w) =>
            w === token ||
            (w !== 'off' && w !== 'on' && /^(username|new-password|one-time-code|address-line[123]|billing|shipping|name|email|tel.*|street-address)$/.test(w)),
        )
    )
      out.push(
        raw(win, 'autocomplete', el, {
          measured: has ? `autocomplete="${cut(has, 30)}"` : 'no autocomplete',
          limit: `autocomplete="${token}"`,
          fix: `Add autocomplete="${token}" to “${cut(says, 40)}”.`,
        }),
      );
  }
  for (const form of all) {
    if (tag(form) !== 'form' || !seen(win, form)) continue;
    const parts = Array.from((form as HTMLFormElement).elements);
    const typed = parts.filter((e) => ['text', 'email', 'tel', 'password', 'url', 'number', 'textarea'].includes((e as HTMLInputElement).type));
    const sends =
      parts.some((e) => ['submit', 'image'].includes((e as HTMLInputElement).type)) || Array.from(form.querySelectorAll('[role=button],button')).length > 0;
    if (typed.length && !sends)
      out.push(
        raw(win, 'form-submit', form, {
          measured: `${typed.length} ${typed.length === 1 ? 'field' : 'fields'}, no submit button`,
          limit: 'one button',
          fix: 'Add a <button type="submit"> that says what will happen.',
        }),
      );
  }
  return out;
}

export interface FlowFacts {
  raws: Raw[];
  main: Action | null;
  stops: number;
}
export function flow(win: Win): FlowFacts {
  const all = walk(win.document);
  const els = all.filter((e) => seen(win, e));
  const { list, main } = mainActions(win, els);
  return {
    raws: [...list, ...farAction(win, all, main), ...links(win, all), ...danger(win, els), ...fields(win, all)],
    main: main ? { selector: selector(win, main), words: name(win, main) } : null,
    stops: all.filter((e) => tabbable(win, e)).length,
  };
}

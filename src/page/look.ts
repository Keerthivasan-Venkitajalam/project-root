// Aesthetic, inside the page. Counts and outliers only.

import { deltaE, hex, lab, parseColour, type Rgb, round } from '../colour.ts';
import type { Raw } from '../types.ts';
import { css, raw, seen, squash, tag, textRuns, type TextRun, up, walk, type Win } from './dom.ts';

const px = (s: string) => Number.parseFloat(s) || 0;

function typeSizes(win: Win, runs: TextRun[]): Raw[] {
  const out: Raw[] = [];
  const sizes = new Map<number, TextRun[]>();
  for (const r of runs) {
    const s = round(px(css(win, r.el).fontSize));
    sizes.set(s, [...(sizes.get(s) ?? []), r]);
    if (s < 12) {
      out.push(raw(win, 'text-tiny', r.el, { measured: `${s} px`, limit: '12 px', fix: `Set this text to 12 px or more.`, group: 'page' }));
    }
  }
  for (const [size, few] of sizes) {
    if (few.length > 2) continue;
    const near = [...sizes].filter(([o, l]) => o !== size && Math.abs(o - size) <= 1 && l.length >= 5).sort((a, b) => b[1].length - a[1].length)[0];
    if (!near) continue;
    for (const r of few)
      out.push(
        raw(win, 'type-near', r.el, {
          measured: `${size} px here, ${near[0]} px in ${near[1].length} other places`,
          limit: 'one size for one job',
          fix: `Use ${near[0]} px here too.`,
          group: 'page',
        }),
      );
  }
  if (sizes.size > 8) {
    const list = [...sizes].sort((a, b) => b[1].length - a[1].length);
    const rare = list[list.length - 1]!;
    out.push(
      raw(win, 'type-count', rare[1][0]!.el, {
        measured: `${sizes.size} sizes: ${list.map(([s, l]) => `${s} px (${l.length})`).join(', ')}`,
        limit: '8 sizes',
        fix: `Start with the sizes used least: ${list
          .slice(-3)
          .map(([s]) => `${s} px`)
          .join(', ')}.`,
        group: 'page',
      }),
    );
  }
  return out;
}

function families(win: Win, runs: TextRun[]): Raw[] {
  const by = new Map<string, TextRun[]>();
  for (const r of runs) {
    const f = css(win, r.el).fontFamily.split(',')[0]!.replace(/["']/g, '').trim();
    by.set(f, [...(by.get(f) ?? []), r]);
  }
  if (by.size <= 3) return [];
  const list = [...by].sort((a, b) => b[1].length - a[1].length);
  const rare = list[list.length - 1]!;
  return [
    raw(win, 'family-count', rare[1][0]!.el, {
      measured: `${by.size} families: ${list.map(([f, l]) => `${f} (${l.length})`).join(', ')}`,
      limit: '3 families',
      fix: `${rare[0]} is used in ${rare[1].length} ${rare[1].length === 1 ? 'place' : 'places'}. Use one of the others there.`,
      group: 'page',
    }),
  ];
}

function nearColours(win: Win, els: Element[], runs: TextRun[]): Raw[] {
  const kinds: Record<'text' | 'background' | 'border', Map<string, Element[]>> = { text: new Map(), background: new Map(), border: new Map() };
  const add = (kind: keyof typeof kinds, value: string, el: Element) => {
    const c = parseColour(value);
    if (!c || c[3] < 1) return;
    const h = hex([c[0], c[1], c[2]]);
    kinds[kind].set(h, [...(kinds[kind].get(h) ?? []), el]);
  };
  for (const r of runs) add('text', css(win, r.el).color, r.el);
  for (const el of els) {
    const s = css(win, el);
    add('background', s.backgroundColor, el);
    if (px(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none') add('border', s.borderTopColor, el);
  }
  const out: Raw[] = [];
  const toLab = (h: string) => lab([1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as unknown as Rgb);
  for (const [kind, map] of Object.entries(kinds)) {
    const list = [...map].map(([h, l]) => ({ h, l, lab: toLab(h) }));
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = list[i]!.l.length >= list[j]!.l.length ? [list[i]!, list[j]!] : [list[j]!, list[i]!];
        const d = deltaE(a.lab, b.lab);
        if (d >= 2) continue;
        out.push(
          raw(win, 'colour-near', b.l[0]!, {
            measured: `${kind} ${b.h} (${b.l.length}×) and ${a.h} (${a.l.length}×), difference ${round(d)}`,
            limit: 'a difference of 2 or more',
            fix: `Use ${a.h} in both places.`,
            group: 'page',
          }),
        );
      }
    }
  }
  return out;
}

function mode(values: number[]): { value: number; n: number } {
  let best = { value: 0, n: 0 };
  for (const v of values) {
    const n = values.filter((o) => Math.abs(o - v) <= 0.5).length;
    if (n > best.n) best = { value: v, n };
  }
  return best;
}

/** Siblings of one kind, stacked or in a row: is one of them off by a little? */
function rhythm(win: Win, els: Element[]): Raw[] {
  const out: Raw[] = [];
  for (const parent of els) {
    const kids = Array.from(parent.children).filter((k) => {
      if (!seen(win, k)) return false;
      const s = css(win, k);
      return !['absolute', 'fixed', 'sticky'].includes(s.position) && !s.display.startsWith('inline') && s.float === 'none';
    });
    if (kids.length < 4) continue;
    const boxes = kids.map((k) => k.getBoundingClientRect());
    const stacked = boxes.every((b, i) => i === 0 || b.top >= boxes[i - 1]!.bottom - 0.5);
    const row = !stacked && boxes.every((b, i) => i === 0 || (b.left >= boxes[i - 1]!.right - 0.5 && Math.abs(b.top - boxes[0]!.top) < 1));
    if (!stacked && !row) continue;
    if (kids.every((k) => tag(k) === tag(kids[0]!))) {
      const gaps = boxes.slice(1).map((b, i) => (stacked ? b.top - boxes[i]!.bottom : b.left - boxes[i]!.right));
      const m = mode(gaps);
      gaps.forEach((g, i) => {
        const off = Math.abs(g - m.value);
        // Two gaps of the same odd size are a second rhythm, not a slip.
        if (m.n < 3 || m.n < gaps.length * 0.6 || off <= 0.75 || off > 12 || gaps.filter((o) => Math.abs(o - g) <= 0.5).length > 1) return;
        out.push(
          raw(win, 'gap-odd', kids[i + 1]!, {
            measured: `${round(g)} px here, ${round(m.value)} px in ${m.n} of ${gaps.length} gaps`,
            limit: `${round(m.value)} px, the gap around it`,
            fix: `Make the space before this ${round(m.value)} px.`,
          }),
        );
      });
    }
    if (stacked) {
      const lefts = boxes.map((b) => b.left);
      const m = mode(lefts);
      lefts.forEach((x, i) => {
        const off = Math.abs(x - m.value);
        if (m.n < 3 || off <= 0.75 || off > 4) return;
        out.push(
          raw(win, 'edge-odd', kids[i]!, {
            measured: `${round(off)} px ${x > m.value ? 'right' : 'left'} of the edge ${m.n} neighbours share`,
            limit: '0 px',
            fix: `Move it ${round(off)} px ${x > m.value ? 'left' : 'right'}, or far enough to look meant.`,
          }),
        );
      });
    }
  }
  return out;
}

function prose(win: Win, runs: TextRun[]): Raw[] {
  const out: Raw[] = [];
  const blocks = new Set<Element>();
  for (const r of runs) {
    let e: Element | null = r.el;
    while (e && css(win, e).display.startsWith('inline')) e = up(e);
    if (e && !['pre', 'textarea', 'select'].includes(tag(e))) blocks.add(e);
  }
  for (const el of blocks) {
    const s = css(win, el);
    const text = squash((el as HTMLElement).innerText);
    const range = win.document.createRange();
    range.selectNodeContents(el);
    const tops: number[] = [];
    let last = 0;
    let widest = 0;
    for (const b of range.getClientRects()) {
      if (b.width < 2) continue;
      if (!tops.some((t) => Math.abs(t - b.top) < b.height * 0.6)) tops.push(b.top);
      widest = Math.max(widest, b.right);
      last = b.right;
    }
    const lines = tops.length;
    const left = el.getBoundingClientRect().left;
    const full = lines - 1 + Math.min(1, Math.max(0.05, (last - left) / Math.max(1, widest - left)));
    const each = Math.round(text.length / full);
    if (lines >= 2 && text.length > 160 && each > 80 && !Array.from(el.children).some((c) => css(win, c).display === 'block'))
      out.push(
        raw(win, 'line-long', el, {
          measured: `about ${each} characters on a line`,
          limit: '80 characters',
          fix: `Give this block a width, for example max-width: 65ch.`,
          group: 'page',
        }),
      );
    const size = px(s.fontSize);
    const lead = s.lineHeight === 'normal' ? null : px(s.lineHeight) / size;
    if (lines >= 2 && text.length > 160 && lead !== null && lead < 1.295 && size < 24)
      out.push(
        raw(win, 'lines-tight', el, {
          measured: `line height ${round(lead, 2)}`,
          limit: '1.3',
          fix: 'Set line-height to 1.5 for running text.',
          group: 'page',
        }),
      );
    const slow = (what: string, fix: string) =>
      out.push(raw(win, 'text-slow', el, { measured: `${what}, ${text.length} characters`, limit: 'not for running text', fix, group: what }));
    if (lines >= 2 && s.textAlign === 'justify') slow('justified', 'Set text-align: start. Justified text opens uneven gaps between words.');
    const letters = text.replace(/[^\p{L}]/gu, '');
    if (letters.length > 60 && (s.textTransform === 'uppercase' || (letters === letters.toUpperCase() && letters !== letters.toLowerCase())))
      slow('all capitals', 'Write it in ordinary case. Capitals take away the shape of the words.');
    if (lines >= 2 && text.length > 160 && s.fontStyle === 'italic') slow('all italic', 'Set the block upright and keep italics for a few words.');
  }
  return out;
}

export function look(win: Win): Raw[] {
  const runs = textRuns(win);
  const els = walk(win.document).filter((e) => seen(win, e));
  return [...typeSizes(win, runs), ...families(win, runs), ...nearColours(win, els, runs), ...rhythm(win, els), ...prose(win, runs)];
}

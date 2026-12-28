// Reads the contrast of one piece of text from the pixels behind it.

import { contrast, over, type Rgb } from './colour.ts';
import type { TextFact } from './page/use.ts';
import type { Held, Pixels } from './stage/types.ts';
import type { Rect } from './types.ts';

export interface Reading {
  /** A tenth of the area behind the text is at this contrast or lower. */
  low: number;
  behind: Rgb;
  /** The colour of the text as drawn there. */
  front: Rgb;
}

/** `wall` is a picture of the page with its words made invisible. */
export function readContrast(t: TextFact, wall: Pixels, lines: readonly Rect[] = t.lines): Reading | null {
  const found: { c: number; at: Rgb; front: Rgb }[] = [];
  const known = new Map<number, { c: number; at: Rgb; front: Rgb }>();
  for (const l of lines) {
    const [x0, y0] = [Math.max(0, Math.ceil(l.x)), Math.max(0, Math.ceil(l.y))];
    const [x1, y1] = [Math.min(wall.w, Math.floor(l.x + l.w)), Math.min(wall.h, Math.floor(l.y + l.h))];
    const [dx, dy] = [Math.max(1, Math.floor((x1 - x0) / 40)), Math.max(1, Math.floor((y1 - y0) / 10))];
    for (let y = y0; y < y1; y += dy)
      for (let x = x0; x < x1; x += dx) {
        const i = (y * wall.w + x) * 4;
        const at: Rgb = [wall.data[i]!, wall.data[i + 1]!, wall.data[i + 2]!];
        const key = (at[0] << 16) | (at[1] << 8) | at[2];
        let r = known.get(key);
        if (!r) {
          const front = drawn(t, at);
          r = { c: contrast(front, at), at, front };
          known.set(key, r);
        }
        found.push(r);
      }
  }
  if (found.length < 8) return null;
  found.sort((a, b) => a.c - b.c);
  const low = found[Math.floor(found.length * 0.1)]!;
  return { low: low.c, behind: low.at, front: low.front };
}

/** Why the pixels behind this text say nothing about its contrast, if they do not. */
export const unreadable = (t: TextFact) => t.why.startsWith('the text is filled') || t.why.startsWith('a filter');

/** Goes to each piece of text and reads it there, in the window, as a person would see it. */
export async function readClose(p: Held, texts: readonly TextFact[]): Promise<Map<TextFact, Reading>> {
  const out = new Map<TextFact, Reading>();
  if (!p.view) return out;
  await p.probe('sheet', 'no-words', true);
  try {
    for (const t of texts) {
      const at = await p.probe('bring', t.place.selector);
      if (!at?.top || !at.lines.length) continue;
      const x = Math.max(0, Math.floor(Math.min(...at.lines.map((l) => l.x))));
      const y = Math.max(0, Math.floor(Math.min(...at.lines.map((l) => l.y))));
      const [w, h] = [Math.max(...at.lines.map((l) => l.x + l.w)) - x, Math.max(...at.lines.map((l) => l.y + l.h)) - y];
      const r = readContrast(
        t,
        await p.view({ x, y, w, h }),
        at.lines.map((l) => ({ ...l, x: l.x - x, y: l.y - y })),
      );
      if (r) out.set(t, r);
    }
  } finally {
    await p.probe('sheet', 'no-words', false);
  }
  return out;
}

/** The colour of the text on this background, with its own alpha and the opacity of the groups it sits in. */
export function drawn(t: Pick<TextFact, 'colour' | 'alpha' | 'opacity' | 'groupFill'>, at: Rgb): Rgb {
  if (!t.groupFill || t.opacity === 1) return over([...t.colour, t.alpha], at);
  // at = o·fill + (1−o)·page, and the text is o·(text over fill) + (1−o)·page. The page cancels out.
  const own = over([...t.colour, t.alpha / t.opacity], t.groupFill);
  return [0, 1, 2].map((k) => at[k]! + t.opacity * (own[k]! - t.groupFill![k]!)) as unknown as Rgb;
}

export const needs = (t: Pick<TextFact, 'large'>) => (t.large ? 3 : 4.5);

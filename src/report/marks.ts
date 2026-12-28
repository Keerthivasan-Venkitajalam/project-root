// The reviewers' marks, one sheet of tracing paper each. Every reviewer has a mark of its own shape, so colour is never needed to tell them apart.

import type { Finding, Rect, ReviewerId } from '../types.ts';

export const ORDER: readonly ReviewerId[] = ['aesthetic', 'flow', 'accessibility', 'persona'];
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => String(Math.round(v * 10) / 10);

/** Small, steady wobble: the same finding is always drawn the same way. */
function hand(seed: number) {
  let s = seed || 1;
  return (by: number) => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647 - 0.5) * 2 * by;
  };
}

/** A grease pencil goes round it once and a bit. */
function ring(r: Rect, w: (by: number) => number): string {
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  const [rx, ry] = [r.w / 2 + 12 + Math.min(18, r.w * 0.04), r.h / 2 + 10 + Math.min(10, r.h * 0.12)];
  const steps = 18;
  const pts = Array.from({ length: steps + 4 }, (_, i) => {
    const a = -2.2 + (i / steps) * Math.PI * 2;
    const drift = 1 + (i / steps) * 0.05;
    return [cx + Math.cos(a) * rx * drift + w(2), cy + Math.sin(a) * ry * drift + w(2)] as const;
  });
  let d = `M${n(pts[0]![0])} ${n(pts[0]![1])}`;
  for (let i = 1; i < pts.length - 1; i++)
    d += `Q${n(pts[i]![0])} ${n(pts[i]![1])} ${n((pts[i]![0] + pts[i + 1]![0]) / 2)} ${n((pts[i]![1] + pts[i + 1]![1]) / 2)}`;
  return `<path pathLength="1" d="${d}"/>`;
}
/** A dimension line with its ticks, as on a plan. */
function dimension(r: Rect): string {
  const [x0, x1, y] = [r.x - 2, r.x + r.w + 2, r.y + r.h + 9];
  const t = (x: number) => `M${n(x)} ${n(r.y - 4)}V${n(y + 7)}M${n(x - 5)} ${n(y + 5)}L${n(x + 5)} ${n(y - 5)}`;
  return `<path pathLength="1" d="M${n(x0 - 8)} ${n(y)}H${n(x1 + 8)}${t(x0)}${t(x1)}"/>`;
}
/** A route arrives at it: corner brackets and an arrow. */
function route(r: Rect): string {
  const [x0, y0, x1, y1] = [r.x - 7, r.y - 7, r.x + r.w + 7, r.y + r.h + 7];
  const c = Math.min(16, (x1 - x0) / 3, (y1 - y0) / 2);
  return `<path pathLength="1" d="M${n(x0)} ${n(y0 + c)}V${n(y0)}H${n(x0 + c)}M${n(x1 - c)} ${n(y0)}H${n(x1)}V${n(y0 + c)}M${n(x1)} ${n(y1 - c)}V${n(y1)}H${n(x1 - c)}M${n(x0 + c)} ${n(y1)}H${n(x0)}V${n(y1 - c)}M${n(x0 - 32)} ${n(y0 - 20)}L${n(x0 - 4)} ${n(y0 - 4)}m-14 0h14v-13"/>`;
}
/** Where a thumb or a finger has been: a dashed box with round corners. */
const touched = (r: Rect): string => `<rect class="dash" x="${n(r.x - 8)}" y="${n(r.y - 8)}" width="${n(r.w + 16)}" height="${n(r.h + 16)}" rx="14"/>`;

const DRAW: Record<ReviewerId, (r: Rect, w: (by: number) => number) => string> = { aesthetic: dimension, flow: route, accessibility: ring, persona: touched };

/** A sample of the pen for the legend. */
export const pen = (by: ReviewerId): string =>
  `<svg class="pen pen-${by}" viewBox="0 -10 68 48" aria-hidden="true">${DRAW[by]({ x: by === 'flow' ? 42 : 20, y: by === 'aesthetic' ? 5 : by === 'flow' ? 19 : 12, w: by === 'flow' ? 10 : 26, h: by === 'flow' ? 8 : 10 }, hand(7))}</svg>`;

export interface Sheets {
  svg: Record<ReviewerId, string>;
  /** The numbers of the list, on top of all four sheets. */
  numbers: string;
}
/** The four sheets for a page of this size. */
export function sheets(findings: readonly Finding[], w: number, h: number): Sheets {
  const svg = { aesthetic: '', flow: '', accessibility: '', persona: '' };
  let numbers = '';
  const taken: { x: number; y: number }[] = [];
  findings.forEach((f, i) => {
    const drawn = f.places.filter((p) => p.rect.w > 0 && p.rect.y < h && p.rect.x < w).slice(0, 12);
    for (const [k, p] of drawn.entries()) {
      const r = { x: Math.max(10, p.rect.x), y: Math.max(10, p.rect.y), w: Math.min(p.rect.w, w - p.rect.x - 10), h: Math.min(p.rect.h, h - p.rect.y - 10) };
      const whole = r.h > 420 || r.w * r.h > w * 380;
      // A mark around half the page says nothing. It gets its number in the margin.
      if (!whole) for (const by of f.by) svg[by] += `<g class="mark ${f.weight}" data-id="${esc(f.id)}">${DRAW[by](r, hand(i * 31 + k * 7 + 3))}</g>`;
      if (k > 0) continue;
      let at = { x: Math.min(w - 24, Math.max(24, r.x - 6)), y: Math.max(24, r.y - 10) };
      for (let tries = 0; tries < 12 && taken.some((t) => Math.hypot(t.x - at.x, t.y - at.y) < 42); tries++) at = { x: at.x + 42, y: at.y };
      if (at.x > w - 24) at = { x: w - 24, y: at.y + 42 };
      taken.push(at);
      numbers += `<g class="tag ${f.weight}" data-id="${esc(f.id)}" data-by="${f.by.join(' ')}" transform="translate(${n(at.x)} ${n(at.y)})"><g><circle r="15"/><text y="6">${i + 1}</text></g></g>`;
    }
  });
  return { svg, numbers };
}

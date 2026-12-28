// The review as text, for a terminal and for a coding agent.

import type { Finding, Review, ReviewerId, Weight } from '../types.ts';

export const NAMES: Record<ReviewerId, string> = { aesthetic: 'Aesthetic', flow: 'UX flow', accessibility: 'Accessibility', persona: 'Persona' };
export const WEIGHTS: Record<Weight, string> = { stops: 'stops someone', slows: 'slows someone down', look: 'worth a look' };

export const count = (r: Pick<Review, 'findings'>, w: Weight) => r.findings.filter((f) => f.weight === w).length;
export const summary = (r: Pick<Review, 'findings'>) =>
  `${count(r, 'stops')} ${count(r, 'stops') === 1 ? 'stops' : 'stop'} someone, ${count(r, 'slows')} ${count(r, 'slows') === 1 ? 'slows' : 'slow'} someone down, ${count(r, 'look')} worth a look`;

type Paint = (style: 'bold' | 'dim' | 'red' | 'yellow', s: string) => string;
const CODES = { bold: 1, dim: 2, red: 31, yellow: 33 };
export const colours: Paint = (style, s) => `\u001b[${CODES[style]}m${s}\u001b[0m`;
export const plain: Paint = (_, s) => s;

function one(f: Finding, n: string, paint: Paint, mark: string): string[] {
  const p = f.places[0]!;
  const tint = f.weight === 'stops' ? 'red' : f.weight === 'slows' ? 'yellow' : 'dim';
  const out = [
    `${paint('bold', `${n.padStart(3)}  ${f.title}`)}${mark}`,
    `     ${paint(tint, WEIGHTS[f.weight])}: ${f.who}. Seen by ${f.by.map((b) => NAMES[b]).join(' and ')}. ${f.id}`,
    `     at        ${p.selector}${p.text ? `  “${p.text}”` : ''}`,
  ];
  if (f.places.length > 1)
    out.push(
      `               and ${f.places.length - 1} more: ${f.places
        .slice(1, 4)
        .map((x) => x.selector)
        .join(', ')}${f.places.length > 4 ? ', …' : ''}`,
    );
  out.push(`     measured  ${f.measured}`, `     limit     ${f.limit}  ${paint('dim', `(${f.source})`)}`, `     fix       ${f.fix}`);
  for (const o of f.opinions) out.push(`     ${o.verdict === 'confirms' ? 'confirmed' : 'objection'} ${NAMES[o.by]} ${o.how}: ${o.measured}`);
  if (f.note) out.push(`     note      ${f.note}`);
  return out;
}

/** What the memory says about one finding. */
export function change(r: Pick<Review, 'since'>, id: string): string {
  const s = r.since?.still.find((x) => x.id === id);
  if (r.since?.fresh.includes(id)) return '  (new)';
  return s && s.was !== s.now ? `  (${s.was} places last time, ${s.now} now)` : '';
}

export function text(r: Review, paint: Paint = plain): string {
  const out = ['', `${paint('bold', r.title || 'No title')}  ${paint('dim', r.page)}`, `${summary(r)}. ${(r.took / 1000).toFixed(1)} s`, ''];
  if (r.since)
    out.push(
      `Since ${r.since.when.slice(0, 16).replace('T', ' ')}: ${r.since.fixed.length} fixed, ${r.since.fresh.length} new, ${r.since.still.length} still there`,
      ...r.since.fixed.map((f) => `     fixed     ${f.title}${f.text ? `  “${f.text}”` : ''}`),
      '',
    );
  r.findings.forEach((f, i) => {
    out.push(...one(f, String(i + 1), paint, change(r, f.id)), '');
  });
  if (r.objected.length) {
    out.push(paint('bold', 'Said by one reviewer, contradicted by another. Not counted.'));
    for (const f of r.objected)
      out.push(
        `     ${f.title}  ${f.places[0]!.selector}`,
        `               ${f.measured}. ${f.opinions.map((o) => `${NAMES[o.by]} ${o.how}: ${o.measured}`).join('. ')}`,
      );
    out.push('');
  }
  out.push(paint('bold', 'Nobody here could judge'));
  for (const u of r.unjudged) out.push(`     ${u.what}. ${paint('dim', u.why)}`);
  if (r.words?.dropped.length)
    out.push(
      '',
      `${r.words.model} wrote ${r.words.kept + r.words.dropped.length} sentences. ${r.words.dropped.length} did not point at a finding and were dropped.`,
    );
  out.push('');
  return out.join('\n');
}

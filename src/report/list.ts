// The one list everybody agreed on, as HTML. The report and the website show the same one.

import type { Finding, Opinion, Review, ReviewerId, Weight } from '../types.ts';
import { esc, ORDER, pen, sheets } from './marks.ts';
import { change, count, NAMES, WEIGHTS } from './text.ts';

const GLYPH: Record<Weight, string> = {
  stops: '<svg class="w" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/></svg>',
  slows: '<svg class="w half" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 2a6 6 0 0 1 0 12z"/></svg>',
  look: '<svg class="w open" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/></svg>',
};
const link = (source: string) => {
  const m = /^(.*?)\s*(https:\/\/\S+)$/.exec(source);
  return m ? `<a href="${esc(m[2]!)}">${esc(m[1]!)}</a>` : esc(source);
};
const spoken = (o: Opinion) =>
  `<li class="${o.verdict}"><b>${NAMES[o.by]}</b> ${esc(o.how)}: ${esc(o.measured)}. <i>${o.verdict === 'confirms' ? 'Agrees.' : 'Objects.'}</i></li>`;
const team = (by: readonly ReviewerId[]) => by.map((b) => NAMES[b]).join(' and ');

function item(f: Finding, i: number, r: Review): string {
  const p = f.places[0]!;
  // Two lines that read the same are told apart by where they are.
  const twin = r.findings.some((x) => x !== f && x.title === f.title);
  const more = [twin && p.text ? `“${p.text}”` : '', change(r, f.id).trim().replace(/[()]/g, '')].filter(Boolean).join(', ');
  return `<li class="finding ${f.weight}" data-id="${esc(f.id)}"><details><summary><span class="num">${i + 1}</span><span class="what">${esc(f.title)}${more ? ` <small>${esc(more)}</small>` : ''}</span><span class="weight">${GLYPH[f.weight]}${WEIGHTS[f.weight]}</span></summary>
<div class="proof">${f.picture ? `<img src="${f.picture}" alt="The place on the page, cut out">` : ''}<p class="at">${p.text ? `“${esc(p.text)}” ` : ''}<code>${esc(p.selector)}</code>${f.places.length > 1 ? ` and ${f.places.length - 1} more` : ''}</p>
<dl><dt>Measured</dt><dd>${esc(f.measured)}</dd><dt>Limit</dt><dd>${esc(f.limit)}. ${link(f.source)}</dd><dt>Fix</dt><dd>${esc(f.fix)}</dd><dt>For</dt><dd>${esc(f.who)}</dd></dl>
<ul class="said"><li><b>${team(f.by)}</b> measured this.</li>${f.opinions.map(spoken).join('')}</ul>${f.note ? `<p class="note">${esc(f.note)}</p>` : ''}</div></details></li>`;
}

export function list(r: Review): string {
  const since = r.since
    ? `<details class="since"><summary><b>${r.since.fixed.length} fixed</b>, ${r.since.fresh.length} new, ${r.since.still.length} still there</summary><ul>${r.since.fixed.map((f) => `<li><s>${esc(f.title)}</s>${f.text ? ` “${esc(f.text)}”` : ''}</li>`).join('')}</ul></details>`
    : '';
  const tally = (['stops', 'slows', 'look'] as const)
    .map((w) => `<li>${GLYPH[w]}<b>${count(r, w)}</b> ${count(r, w) === 1 ? WEIGHTS[w] : WEIGHTS[w].replace('s someone', ' someone')}</li>`)
    .join('');
  const objected = r.objected.length
    ? `<details class="aside"><summary>${r.objected.length} taken off the list</summary><p>One reviewer said it, another measured it and objected.</p><ul>${r.objected.map((f) => `<li><b>${esc(f.title)}</b> <code>${esc(f.places[0]!.selector)}</code> ${esc(f.measured)}.<ul class="said">${f.opinions.map(spoken).join('')}</ul></li>`).join('')}</ul></details>`
    : '';
  return `${since}<ul class="tally">${tally}</ul><ol class="list">${r.findings.map((f, i) => item(f, i, r)).join('') || '<li class="none">Nothing to put on the list.</li>'}</ol>${objected}<details class="aside"><summary>${r.unjudged.length} things nobody here could judge</summary><ul>${r.unjudged.map((u) => `<li><b>${esc(u.what)}.</b> ${esc(u.why)}</li>`).join('')}</ul></details>`;
}

/** The four switches. Each lifts one sheet off the page. */
export const tabs = (r: Pick<Review, 'findings'>): string =>
  ORDER.map((by) => {
    const n = r.findings.filter((f) => f.by.includes(by)).length;
    return `<button type="button" class="tab" data-sheet="${by}" aria-pressed="true">${pen(by)}<span>${NAMES[by]}</span><b>${n}</b></button>`;
  }).join('');

export const overlay = (r: Pick<Review, 'findings'>, w: number, h: number): string => {
  const s = sheets(r.findings, w, h);
  const svg = (inside: string) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin meet" aria-hidden="true">${inside}</svg>`;
  return `${ORDER.map((by) => `<div class="trace trace-${by}" data-sheet="${by}">${svg(s.svg[by])}</div>`).join('')}<div class="trace numbers">${svg(s.numbers)}</div>`;
};

// The coordinator. Starts the four reviewers together, lets them answer each other, and writes one list.

import { Board, type Pin } from './board.ts';
import { clean } from './clean.ts';
import type { Judge } from './judge.ts';
import { accessibility } from './reviewers/accessibility.ts';
import { aesthetic } from './reviewers/aesthetic.ts';
import { flow } from './reviewers/flow.ts';
import { persona } from './reviewers/persona.ts';
import type { Reviewer } from './reviewers/shared.ts';
import { RULES, type RuleId, SAME } from './rules.ts';
import { PHONE, type Pixels, type Stage, type State, ZOOMED } from './stage/types.ts';
import type { Effort, Finding, Opinion, Review, ReviewerId, Weight } from './types.ts';

export const REVIEWERS: readonly Reviewer[] = [aesthetic, flow, accessibility, persona];

const WEIGHT: Record<Weight, number> = { stops: 0, slows: 1, look: 2 };
const EFFORT: Record<Effort, number> = { small: 0, medium: 1, large: 2 };

/** A short name for a finding that does not change between two reviews (FNV-1a). */
export function idOf(rule: string, group: string): string {
  let h = 0x811c9dc5;
  for (const c of `${rule}|${group}`) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return `${rule}-${h.toString(36).padStart(7, '0').slice(0, 5)}`;
}

/** Same rule, same group: one finding in several places. Two rules that name one fault: one finding by two reviewers. */
export function gather(pins: readonly Pin[]): Finding[] {
  const out = new Map<string, Finding>();
  for (const { by, raw } of pins) {
    const rule = RULES[raw.rule as RuleId];
    if (!rule) throw new Error(`No rule called ${raw.rule}`);
    const id = idOf(raw.rule, raw.group);
    const have = out.get(id);
    if (!have) {
      out.set(id, {
        id,
        rule: raw.rule,
        title: rule.title,
        weight: raw.weight ?? rule.weight,
        who: rule.who,
        by: [by],
        measured: raw.measured,
        limit: raw.limit,
        source: rule.source,
        fix: raw.fix,
        effort: rule.effort,
        places: [raw.place],
        opinions: [],
        ...(raw.note ? { note: raw.note } : {}),
      });
      continue;
    }
    if (!have.by.includes(by)) have.by.push(by);
    if (WEIGHT[raw.weight ?? rule.weight] < WEIGHT[have.weight]) have.weight = raw.weight ?? rule.weight;
    if (have.places.some((p) => p.selector === raw.place.selector)) continue;
    have.places.push(raw.measured === have.measured || raw.place.value !== undefined ? raw.place : { ...raw.place, value: raw.measured });
  }
  for (const [first, second] of SAME) {
    for (const f of [...out.values()].filter((x) => x.rule === second)) {
      const taken = [...out.values()].filter((x) => x.rule === first);
      const left = f.places.filter((p) => {
        const host = taken.find((t) => t.places.some((q) => q.selector === p.selector));
        if (!host) return true;
        for (const by of f.by) if (!host.by.includes(by)) host.by.push(by);
        return false;
      });
      if (!left.length) out.delete(f.id);
      else f.places = left;
    }
  }
  return [...out.values()];
}

/** Who is stopped comes first, then who is slowed down; within each, the quick fixes, then the widespread faults. */
export function rank(list: Finding[]): Finding[] {
  const sure = (f: Finding) => (f.opinions.some((o) => o.verdict === 'confirms') || f.by.length > 1 ? 0 : 1);
  return list.sort(
    (a, b) =>
      WEIGHT[a.weight] - WEIGHT[b.weight] ||
      EFFORT[a.effort] - EFFORT[b.effort] ||
      sure(a) - sure(b) ||
      b.places.length - a.places.length ||
      a.id.localeCompare(b.id),
  );
}

const ASKED = 12;

/** Every other reviewer who can measure this in its own way is asked, place by place. */
async function answer(stage: Stage, f: Finding, reviewers: readonly Reviewer[]): Promise<{ kept: Finding | null; objected: Finding | null }> {
  const kept: Finding['places'] = [];
  const lost: Finding['places'] = [];
  const said = new Map<string, Opinion & { n: number }>();
  for (const [i, place] of f.places.entries()) {
    let against = false;
    if (i < ASKED)
      for (const r of reviewers) {
        const ask = r.answers[f.rule as RuleId];
        if (!ask || (f.by.length === 1 && f.by[0] === r.id)) continue;
        // An answer that fails is no answer. The finding stands on its own measurement.
        const o = await ask(stage, { ...f, measured: i === 0 ? f.measured : (place.value ?? f.measured), places: [place] }).catch(() => null);
        if (!o) continue;
        const key = `${r.id} ${o.verdict} ${o.how}`;
        const have = said.get(key);
        if (have) have.n++;
        else said.set(key, { by: r.id, ...o, n: 1 });
        if (o.verdict === 'objects') against = true;
      }
    (against ? lost : kept).push(place);
  }
  const opinions = (v: Opinion['verdict']) =>
    [...said.values()].filter((o) => o.verdict === v).map(({ n, ...o }) => (n > 1 ? { ...o, measured: `${o.measured} (and ${n - 1} more)` } : o));
  return {
    kept: kept.length ? { ...f, places: kept, opinions: opinions('confirms') } : null,
    objected: lost.length ? { ...f, places: lost, opinions: opinions('objects') } : null,
  };
}

const PICTURES = 40;
/** Some faults only show on a small window or with wider spacing, so that is where their picture is taken. */
const WHERE: Partial<Record<RuleId, State>> = {
  'target-small': PHONE,
  'sideways-scroll': ZOOMED,
  'cut-at-zoom': ZOOMED,
  'cut-when-spaced': { sheet: 'spacing' },
};

async function photograph(stage: Stage, f: Finding, draw: (p: Pixels) => string): Promise<void> {
  if (['html', 'head', 'meta'].includes(f.places[0]!.selector.split(/[ >]/)[0]!)) return;
  await stage.at(WHERE[f.rule as RuleId] ?? {}, async (p) => {
    const at = p.view ? await p.probe('bring', f.places[0]!.selector) : null;
    if (!at || !p.view) return;
    const b = at.box;
    const pixels = await p.view({ x: b.x - 16, y: b.y - 16, w: Math.min(b.w, 860) + 32, h: Math.min(b.h, 260) + 32 });
    if (pixels.w > 4 && pixels.h > 4) f.picture = draw(pixels);
  });
}

export interface Options {
  version: string;
  only?: readonly ReviewerId[];
  /** Press the buttons that are safe to press, and measure what they open. */
  interact?: boolean;
  /** Judges whether words fit what they stand for. */
  judge?: Judge;
  /** Turns pixels into a picture, for one picture of each finding. */
  draw?: (p: Pixels) => string;
  /** Called when something happens, for a page that shows the review as it goes. */
  on?: (event: { kind: 'start' | 'done' | 'answers'; by?: ReviewerId; pins: readonly Pin[] }) => void;
  now?: () => Date;
}

export async function review(stage: Stage, o: Options): Promise<Review> {
  const started = performance.now();
  const board = new Board();
  board.interact = o.interact ?? false;
  if (o.judge) board.judge = o.judge;
  const team = REVIEWERS.filter((r) => !o.only || o.only.includes(r.id));
  const page = await stage.at({}, (p) => p.probe('page'));
  if (!team.some((r) => r.id === 'flow')) board.tell('main', null);
  await Promise.all(
    team.map(async (r) => {
      o.on?.({ kind: 'start', by: r.id, pins: board.pins });
      try {
        await r.review(stage, board);
      } catch (e) {
        board.leave(r.id, `Everything after an error in the ${r.name} review`, String((e as Error).message).split('\n')[0]!, true);
        board.tell('main', null);
      }
      o.on?.({ kind: 'done', by: r.id, pins: board.pins });
    }),
  );
  o.on?.({ kind: 'answers', pins: board.pins });
  const findings: Finding[] = [];
  const objected: Finding[] = [];
  for (const f of gather(board.pins)) {
    const { kept, objected: against } = await answer(stage, f, team);
    if (kept) findings.push(kept);
    if (against) objected.push(against);
  }
  // Some faults were measured in a small window. The marks go on the page at its full width.
  const places = [...findings, ...objected].flatMap((f) => f.places);
  const rects = await stage.at({}, (p) =>
    p.probe(
      'where',
      places.map((x) => x.selector),
    ),
  );
  places.forEach((x, i) => {
    x.rect = rects[i] ?? { x: 0, y: 0, w: 0, h: 0 };
  });
  if (o.draw) for (const f of [...rank(findings), ...objected].slice(0, PICTURES)) await photograph(stage, f, o.draw).catch(() => undefined);
  if (page.height > 12_000 && stage.how === 'browser')
    board.leave('accessibility', `Pixels below ${12_000} px`, `The page is ${page.height} px tall. Checks that read the page itself covered all of it.`);
  return clean({
    tool: 'critwall',
    version: o.version,
    page: page.url,
    title: page.title,
    when: (o.now?.() ?? new Date()).toISOString(),
    how: stage.how,
    took: Math.round(performance.now() - started),
    findings: rank(findings),
    objected: rank(objected),
    unjudged: board.unjudged,
    looked: board.looked,
  });
}

// What changed between two reviews of the same page.

import type { Finding, Review, Since } from './types.ts';

export interface Kept {
  page: string;
  when: string;
  findings: { id: string; title: string; text: string; places: number }[];
}

export const keep = (page: string, r: Review): Kept => ({
  page,
  when: r.when,
  findings: r.findings.map((f) => ({ id: f.id, title: f.title, text: f.places[0]!.text, places: f.places.length })),
});

export function compare(before: Kept, now: readonly Finding[]): Since {
  const old = new Map(before.findings.map((f) => [f.id, f.places]));
  const ids = new Set(now.map((f) => f.id));
  return {
    when: before.when,
    fixed: before.findings.filter((f) => !ids.has(f.id)),
    fresh: now.filter((f) => !old.has(f.id)).map((f) => f.id),
    still: now.filter((f) => old.has(f.id)).map((f) => ({ id: f.id, was: old.get(f.id) ?? f.places.length, now: f.places.length })),
  };
}

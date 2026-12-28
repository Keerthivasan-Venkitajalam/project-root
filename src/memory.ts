// What the last review of the same page said, in a plain file: .critwall/<page>.json

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Finding, Review, Since } from './types.ts';

interface Kept {
  page: string;
  when: string;
  findings: { id: string; title: string; text: string; places: number }[];
}

export const pageKey = (url: string) => url.replace(/#.*$/, '').replace(/\/$/, '');
const fileOf = (folder: string, page: string) =>
  join(
    folder,
    `${pageKey(page)
      .replace(/^[a-z]+:\/+/i, '')
      .replace(/[^\w.-]+/g, '_')
      .slice(-90)}.json`,
  );
const line = (f: Finding) => ({ id: f.id, title: f.title, text: f.places[0]!.text, places: f.places.length });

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

/** Compares with the last review of this page and keeps this one in its place. */
export function remember(review: Review, folder: string): Since | undefined {
  const file = fileOf(folder, review.page);
  let since: Since | undefined;
  try {
    const before = JSON.parse(readFileSync(file, 'utf8')) as Kept;
    if (before.page === pageKey(review.page) && Array.isArray(before.findings)) since = compare(before, review.findings);
  } catch {
    // The first review of this page, or a file that is not ours to read.
  }
  mkdirSync(dirname(file), { recursive: true });
  const keep: Kept = { page: pageKey(review.page), when: review.when, findings: review.findings.map(line) };
  writeFileSync(file, `${JSON.stringify(keep, null, 2)}\n`);
  return since;
}

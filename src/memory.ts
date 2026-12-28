// What the last review of the same page said, in a plain file: .critwall/<page>.json

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { compare, type Kept, keep } from './since.ts';
import type { Review, Since } from './types.ts';

export const pageKey = (url: string) => url.replace(/#.*$/, '').replace(/\/$/, '');
const fileOf = (folder: string, page: string) =>
  join(
    folder,
    `${pageKey(page)
      .replace(/^[a-z]+:\/+/i, '')
      .replace(/[^\w.-]+/g, '_')
      .slice(-90)}.json`,
  );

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
  writeFileSync(file, `${JSON.stringify(keep(pageKey(review.page), review), null, 2)}\n`);
  return since;
}

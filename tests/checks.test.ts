// Every check fires on its planted flaw and stays silent on the clean twin, in a real browser.

import { afterAll, describe, it } from 'vitest';
import { review } from '../src/coordinator.ts';
import { RULE_IDS } from '../src/rules.ts';
import { openStage } from '../src/stage/browser.ts';
import type { Review } from '../src/types.ts';
import { browser, quit } from './browser.ts';
import { PAIRS } from './fixtures.ts';

afterAll(quit);

async function look(html: string, interact = false): Promise<Review> {
  const stage = await openStage(await browser(), { html });
  try {
    return await review(stage, { version: 'test', interact });
  } finally {
    await stage.close();
  }
}
const rules = (r: Review) => r.findings.map((f) => f.rule);
const broke = (r: Review) => r.unjudged.filter((u) => u.broke).map((u) => `${u.by}: ${u.why}`);

describe.concurrent('every check, on a planted flaw and on its clean twin', () => {
  for (const id of RULE_IDS) {
    const pair = PAIRS[id];
    it(id, async ({ expect }) => {
      for (const html of [pair.bad, ...(pair.alsoBad ?? [])]) {
        const r = await look(html, pair.interact);
        expect(broke(r)).toEqual([]);
        expect(rules(r), html.slice(html.indexOf('<body'))).toContain(id);
        const f = r.findings.find((x) => x.rule === id)!;
        // A finding has to carry its proof.
        expect(f.measured.length).toBeGreaterThan(3);
        expect(f.limit.length).toBeGreaterThan(0);
        expect(f.fix.length).toBeGreaterThan(5);
        expect(f.places[0]!.selector.length).toBeGreaterThan(0);
      }
      for (const html of [pair.good, ...(pair.alsoGood ?? [])]) {
        const r = await look(html, pair.interact);
        expect(broke(r)).toEqual([]);
        expect(rules(r), html.slice(html.indexOf('<body'))).not.toContain(id);
      }
    });
  }
});

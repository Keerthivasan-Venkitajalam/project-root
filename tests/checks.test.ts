// Every check fires on its planted flaw and stays silent on the clean twin, in a real browser.

import type { Judge } from '../src/judge.ts';
import { afterAll, describe, it } from 'vitest';
import { review } from '../src/coordinator.ts';
import { RULE_IDS } from '../src/rules.ts';
import { openStage } from '../src/stage/browser.ts';
import type { Review } from '../src/types.ts';
import { browser, quit } from './browser.ts';
import { PAIRS } from './fixtures.ts';

afterAll(quit);

async function look(html: string, interact = false, model = false): Promise<Review> {
  const stage = await openStage(await browser(), { html });
  try {
    return await review(stage, { version: 'test', interact, ...(model ? { judge: standIn(html) } : {}) });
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
        const r = await look(html, pair.interact, pair.model);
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
        const r = await look(html, pair.interact, pair.model);
        expect(broke(r)).toEqual([]);
        expect(rules(r), html.slice(html.indexOf('<body'))).not.toContain(id);
      }
    });
  }
});

/** Stands in for a model: whatever is written with “zzz” in it is wrong, and a picture described so is one of text. */
function standIn(html: string): Judge {
  const textPicture = html.includes('zzznotice');
  return {
    model: 'stand-in',
    async yes(q) {
      if (q.startsWith('Is this picture mostly written text')) return textPicture ? 0.98 : 0.02;
      return q.includes('zzz') ? 0.02 : 0.98;
    },
    async say(q) {
      return q.startsWith('Copy the words') ? 'No mooring after nine tonight' : 'Something better';
    },
  };
}

it('hands a model’s opinion over as a doubt, never as a finding', async ({ expect }) => {
  const html = '<!doctype html><html lang="en"><title>Club</title><main><h1>zzz pensions</h1><p>The boats leave at six on Tuesdays.</p></main>';
  const r = await look(html, false, true);
  expect(r.findings.filter((f) => f.by.includes('accessibility'))).toEqual([]);
  expect(r.unjudged.map((u) => u.what).join()).toContain('Worth a look: does “zzz pensions” fit');
});

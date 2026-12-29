// The exam for the checks that need a model: the W3C's own test cases for whether words fit what they stand for.
// The prompts and the threshold were settled before this file was first run, on examples of our own.
// Run: npx tsx bench/meaning.ts [model]     Without a model name it scores the rules alone.
// CRITWALL_ENDPOINT points it at a model server other than the local Ollama.

import { writeFileSync } from 'node:fs';
import { crit } from '../src/crit.ts';
import { launch } from '../src/stage/browser.ts';

const CASES = 'https://www.w3.org/WAI/content-assets/wcag-act-rules/testcases.json';
/** Each W3C rule, and the checks of ours that would be an answer to it. */
const RULES: Record<string, string[]> = {
  qt1vmo: ['alt-words', 'image-text'],
  '0va7u6': ['image-text'],
  b49b2e: [],
  c4a8a4: ['title-missing'],
  cc0f0a: [],
};

interface Case {
  ruleId: string;
  ruleName: string;
  expected: 'passed' | 'failed' | 'inapplicable';
  url: string;
}

const model = process.argv[2];
const all = ((await (await fetch(CASES)).json()) as { testcases: Case[] }).testcases.filter((c) => RULES[c.ruleId] && c.url.endsWith('.html'));
const browser = await launch();
const rows: (Case & { found: string[]; doubted: boolean; error?: string })[] = [];
for (const c of all) {
  try {
    const r = await crit({
      page: c.url,
      memory: null,
      browser,
      only: ['accessibility'],
      ...(model ? { model: { name: model, ...(process.env.CRITWALL_ENDPOINT ? { endpoint: process.env.CRITWALL_ENDPOINT } : {}) } } : {}),
    });
    const broke = r.unjudged.find((u) => u.broke);
    const found = r.findings.map((f) => f.rule).filter((x) => RULES[c.ruleId]!.includes(x));
    rows.push({ ...c, found, doubted: r.unjudged.some((u) => u.what.startsWith('Worth a look')), ...(broke ? { error: broke.why } : {}) });
  } catch (e) {
    rows.push({ ...c, found: [], doubted: false, error: (e as Error).message.split('\n')[0]! });
  }
  const last = rows.at(-1)!;
  console.log(c.ruleId, c.expected.padEnd(12), last.found.join(',') || '-', last.doubted ? 'doubted' : '', last.error ?? '');
}
await browser.close();
const table = Object.keys(RULES).map((id) => {
  const of = rows.filter((r) => r.ruleId === id && !r.error);
  const bad = of.filter((r) => r.expected === 'failed');
  const good = of.filter((r) => r.expected !== 'failed');
  return {
    rule: id,
    name: of[0]?.ruleName,
    found: `${bad.filter((r) => r.found.length).length} of ${bad.length}`,
    falseAlarms: `${good.filter((r) => r.found.length).length} of ${good.length}`,
    doubtedBad: `${bad.filter((r) => r.doubted).length} of ${bad.length}`,
    doubtedGood: `${good.filter((r) => r.doubted).length} of ${good.length}`,
  };
});
console.table(table);
writeFileSync(
  `bench/results/meaning-${model ? model.replace(/[^\w.]+/g, '-') : 'no-model'}.json`,
  `${JSON.stringify({ model: model ?? null, when: new Date().toISOString(), table, cases: rows.map(({ ruleId, expected, url, found, doubted, error }) => ({ ruleId, expected, url, found, doubted, error })) }, null, 1)}\n`,
);

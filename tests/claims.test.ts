// The README may only say what the published results say.

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RULE_IDS } from '../src/rules.ts';

const read = (p: string) => readFileSync(p, 'utf8');
const readme = read('README.md').replace(/ +/g, ' ');
const rows = (label: string) => JSON.parse(read(`bench/results/${label}-planted.json`)).rows as { found: { critwall: string[]; axe: string[] } }[];
const found = (label: string, tool: 'critwall' | 'axe') => rows(label).filter((r) => r.found[tool].length).length;
const good = JSON.parse(read('bench/verdicts-good.json')) as {
  look: number;
  critwall: { true: boolean; why: string }[];
  axe: { true: boolean; why: string }[];
}[];
const reports = (tool: 'critwall' | 'axe') => good.flatMap((p) => p[tool]);

describe('the README', () => {
  it('has the numbers of the first run and of the run after repairs', () => {
    expect(rows('first')).toHaveLength(142);
    expect(readme).toContain(`first run | ${found('first', 'critwall')} of 142 | ${found('first', 'axe')} of 142 |`);
    expect(readme).toContain(`in view | ${found('tuned', 'critwall')} of 142 | ${found('tuned', 'axe')} of 142 |`);
    expect(readme).toContain(
      `${rows('first').filter((r) => !r.found.critwall.length && !r.found.axe.length).length} of the 142 planted faults were found by neither`,
    );
    const onlyAxe = (label: string) => rows(label).filter((r) => !r.found.critwall.length && r.found.axe.length).length;
    expect([onlyAxe('first'), onlyAxe('tuned')]).toEqual([4, 2]);
  });
  it('has the false alarms of both tools', () => {
    const wrong = (tool: 'critwall' | 'axe') => `${reports(tool).filter((r) => !r.true).length} of ${reports(tool).length} reports`;
    expect(readme).toContain(`${good.length} known good pages, first run | ${wrong('critwall')} | **${wrong('axe')}** |`);
    expect(readme).toContain(`${good.reduce((n, p) => n + p.look, 0)} remarks`);
    expect(readme).toContain(`${reports('axe').filter((r) => r.why.includes('best practices')).length} of axe-core’s ${reports('axe').length} reports`);
  });
  it('counts the checks, and points at files that are there', () => {
    for (const file of ['README.md', 'CHANGELOG.md']) expect(read(file)).toMatch(new RegExp(`\\b${RULE_IDS.length} checks`));
    for (const [, path] of readme.matchAll(/(?:\]\(|src="|srcset=")(?!https?:|#)([^)"]+)/g)) expect(existsSync(path!), path).toBe(true);
  });
  it('and every other text has no em dash', () => {
    for (const file of ['README.md', 'CHANGELOG.md', 'SECURITY.md', 'CONTRIBUTING.md', 'site/index.html', 'bench/PLAN.md', 'src/rules.ts', 'src/cli.ts'])
      expect(read(file), file).not.toContain('\u2014');
  });
});

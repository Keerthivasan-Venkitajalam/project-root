// The proof, as described in PLAN.md.
//   npm run bench planted [from] [to]   142 planted failures, ours and axe-core on the same load
//   npm run bench good                  pages that are known to be good
//   npm run bench score                 the tables, from the files in bench/results

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import type { AxeResults } from 'axe-core';
import type { Browser } from 'playwright-core';
import { review } from '../src/coordinator.ts';
import { find } from './find.ts';
import { launch, openStage } from '../src/stage/browser.ts';

interface Case {
  category: string;
  name: string;
  page: string;
  subjects: string[];
}
interface Said {
  rule: string;
  weight: string;
  at: string;
  says: string;
  places: number;
  /** The element is in <main>, around it, or the page itself. */
  here: boolean;
}
export interface Row {
  page: string;
  name?: string;
  category?: string;
  subjects?: string[];
  critwall: Said[];
  objected: Said[];
  axe: Said[];
  axeAsks: string[];
  found?: { critwall: string[]; axe: string[]; axeAsks: string[] };
}

const read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T;
const frozen = read<{ engine: string; set: string; axe: string }>('bench/frozen.json');
const label = process.env.BENCH_LABEL ?? 'first';
const fileOf = (what: string) => `bench/results/${label}-${what}.json`;

async function both(browser: Browser, url: string): Promise<Pick<Row, 'critwall' | 'objected' | 'axe' | 'axeAsks'>> {
  const stage = await openStage(browser, { url });
  try {
    await stage.page.evaluate(readFileSync('node_modules/axe-core/axe.min.js', 'utf8'));
    const axe = await stage.page.evaluate(() =>
      (globalThis as unknown as { axe: { run: (o: object) => Promise<AxeResults> } }).axe.run({ resultTypes: ['violations', 'incomplete'] }),
    );
    const r = await review(stage, { version: 'bench' });
    const here = (at: string) => stage.page.evaluate(find, at);
    const ours = async (list: typeof r.findings): Promise<Said[]> => {
      const out: Said[] = [];
      for (const f of list) {
        const hits: string[] = [];
        for (const p of f.places) if (await here(p.selector)) hits.push(p.selector);
        out.push({ rule: f.rule, weight: f.weight, at: hits[0] ?? f.places[0]!.selector, says: f.measured, places: f.places.length, here: hits.length > 0 });
      }
      return out;
    };
    const theirs: Said[] = [];
    for (const v of axe.violations) {
      const at = v.nodes.map((n) => String(n.target.flat()[0]));
      const hits: string[] = [];
      for (const a of at) if (await here(a)) hits.push(a);
      theirs.push({
        rule: v.id,
        weight: v.impact ?? '',
        at: hits[0] ?? at[0] ?? '',
        says: v.nodes[0]?.failureSummary?.split('\n').slice(1).join(' ').trim() || v.help,
        places: v.nodes.length,
        here: hits.length > 0,
      });
    }
    return { critwall: await ours(r.findings), objected: await ours(r.objected), axe: theirs, axeAsks: axe.incomplete.map((v) => v.id) };
  } finally {
    await stage.close();
  }
}

function save(what: string, rows: Row[], browser: Browser) {
  mkdirSync('bench/results', { recursive: true });
  const changed = (() => {
    try {
      execFileSync('git', [
        'diff',
        '--quiet',
        frozen.engine,
        '--',
        'src/page',
        'src/reviewers',
        'src/coordinator.ts',
        'src/contrast.ts',
        'src/colour.ts',
        'src/rules.ts',
        'src/stage/browser.ts',
      ]);
      return false;
    } catch {
      return true;
    }
  })();
  writeFileSync(
    fileOf(what),
    `${JSON.stringify({ label, engine: frozen.engine, engineChangedSince: changed, axe: frozen.axe, browser: browser.version(), rows }, null, 1)}\n`,
  );
}

async function planted(from: number, to: number) {
  const root = 'bench/pages/set';
  if (!existsSync(root)) {
    execFileSync('git', ['clone', '-q', 'https://github.com/alphagov/accessibility-tool-audit', root]);
    execFileSync('git', ['-C', root, 'checkout', '-q', frozen.set]);
  }
  const types: Record<string, string> = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
  };
  const server = createServer((q, s) => {
    const file = join(root, normalize(decodeURIComponent(new URL(q.url!, 'http://x').pathname)));
    if (!existsSync(file) || extname(file) === '') {
      s.statusCode = 404;
      s.end();
      return;
    }
    s.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
    s.end(readFileSync(file));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const cases = read<Case[]>('bench/cases.json');
  const about = read<Record<'critwall' | 'critwall-tuned' | 'axe', Record<string, string[]>>>('bench/subjects.json');
  // Rules made after the frozen first run have their subjects in a list of their own.
  if (label !== 'first') Object.assign(about.critwall, about['critwall-tuned']);
  const rows: Row[] = existsSync(fileOf('planted')) ? read<{ rows: Row[] }>(fileOf('planted')).rows : [];
  const browser = await launch();
  for (let i = from; i < Math.min(to, cases.length); i++) {
    const c = cases[i]!;
    const said = await both(browser, `${base}/${c.page.split('/').map(encodeURIComponent).join('/')}`);
    const right = (tool: 'critwall' | 'axe', rule: string) => (about[tool][rule] ?? []).some((s) => c.subjects.includes(s));
    const found = {
      critwall: said.critwall.filter((s) => s.here && right('critwall', s.rule)).map((s) => s.rule),
      axe: said.axe.filter((s) => s.here && right('axe', s.rule)).map((s) => s.rule),
      axeAsks: said.axeAsks.filter((s) => right('axe', s)),
    };
    rows[i] = { category: c.category, name: c.name, page: c.page, subjects: c.subjects, found, ...said };
    console.log(`${i + 1} ${c.name.slice(0, 70)} | ours: ${found.critwall.join(',') || '-'} | axe: ${found.axe.join(',') || '-'}`);
    if (i % 10 === 9) save('planted', rows, browser);
  }
  save('planted', rows, browser);
  await browser.close();
  server.close();
}

async function good() {
  const rows: Row[] = existsSync(fileOf('good')) ? read<{ rows: Row[] }>(fileOf('good')).rows : [];
  const browser = await launch();
  for (const url of read<string[]>('bench/good.json')) {
    if (rows.some((r) => r.page === url)) continue;
    rows.push({ page: url, ...(await both(browser, url)) });
    const r = rows.at(-1)!;
    console.log(`${url}\n  ours: ${r.critwall.map((s) => `${s.rule}(${s.weight})`).join(', ') || '-'}\n  axe: ${r.axe.map((s) => s.rule).join(', ') || '-'}`);
    save('good', rows, browser);
    await new Promise((x) => setTimeout(x, 2000));
  }
  await browser.close();
}

function score() {
  const p = read<{ rows: Row[]; browser: string }>(fileOf('planted'));
  const cats = [...new Set(p.rows.map((r) => r.category!))];
  const n = (rows: Row[], t: 'critwall' | 'axe') => rows.filter((r) => r.found![t].length).length;
  console.log(`| Category | Planted | Critwall | axe-core |\n| --- | ---: | ---: | ---: |`);
  for (const c of cats) {
    const rows = p.rows.filter((r) => r.category === c);
    console.log(`| ${c} | ${rows.length} | ${n(rows, 'critwall')} | ${n(rows, 'axe')} |`);
  }
  console.log(`| **All** | **${p.rows.length}** | **${n(p.rows, 'critwall')}** | **${n(p.rows, 'axe')}** |`);
  const only = (a: 'critwall' | 'axe', b: 'critwall' | 'axe') => p.rows.filter((r) => r.found![a].length && !r.found![b].length);
  console.log(
    `\nBoth ${p.rows.filter((r) => r.found!.axe.length && r.found!.critwall.length).length}, only ours ${only('critwall', 'axe').length}, only axe ${only('axe', 'critwall').length}, neither ${p.rows.filter((r) => !r.found!.axe.length && !r.found!.critwall.length).length}`,
  );
  console.log(`axe asks a person in ${p.rows.filter((r) => !r.found!.axe.length && r.found!.axeAsks.length).length} more`);
  console.log(
    `Only axe:\n${only('axe', 'critwall')
      .map((r) => `- ${r.name} (${r.found!.axe.join(', ')})`)
      .join('\n')}`,
  );
}

const [what, a, b] = process.argv.slice(2);
if (what === 'planted') await planted(Number(a ?? 0), Number(b ?? 1e9));
else if (what === 'good') await good();
else score();

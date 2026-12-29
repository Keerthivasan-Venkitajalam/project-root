// Builds the website into dist-site. Every number on it is read from the published results.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { faces } from './assets.mjs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const out = 'dist-site';
const { version } = read('package.json');

const { parts } = await (async () => {
  const r = await build({
    stdin: {
      contents: "export { pen, ORDER } from './src/report/marks.ts'; export { RULE_IDS, RULES } from './src/rules.ts'; export { HELP } from './src/help.ts';",
      resolveDir: '.',
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
  });
  return { parts: await import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].contents).toString('base64')}`) };
})();

const rows = read('bench/results/first-planted.json').rows;
const tuned = read('bench/results/tuned-planted.json').rows;
const good = read('bench/verdicts-good.json');
const hit = (r, tool) => r.found[tool].length > 0;
const n = (f) => rows.filter(f).length;
const reports = (tool) => good.flatMap((p) => p[tool]);

const key = (kind) => `<i class="${kind}" aria-hidden="true"></i>`;
const place = (r) => (hit(r, 'critwall') && hit(r, 'axe') ? 0 : hit(r, 'critwall') ? 1 : hit(r, 'axe') ? 2 : 3);
const board = [...rows]
  .sort((a, b) => place(a) - place(b))
  .map((r) => `<i class="${['both', 'ours', 'axe', 'neither'][place(r)]}"></i>`)
  .join('');
const safe = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Every option, from the help text of the command line. A line that starts further in continues the one before.
const options = [];
for (const line of parts.HELP.split('\n')) {
  const [, name, does] = /^ {2}(\S.*?) {2,}(\S.*)$/.exec(line) ?? [];
  if (name) options.push([name, does]);
  else if (/^ {10,}\S/.test(line) && options.length) options.at(-1)[1] += ` ${line.trim()}`;
}

// Every check, by reviewer. The address in a source becomes a link.
const TEAM = { aesthetic: 'Aesthetic', flow: 'UX flow', accessibility: 'Accessibility', persona: 'Persona' };
const source = (t) => {
  const [, words, url] = /^(.*?) (https:\S+)$/.exec(t) ?? [];
  return url ? `<a href="${url}">${safe(words)}</a>` : safe(t);
};
const rules = Object.entries(TEAM)
  .map(([by, name]) => {
    const mine = parts.RULE_IDS.map((id) => parts.RULES[id]).filter((x) => x.by === by);
    const row = (x) => `<li><span>${safe(x.title)}</span> <small>${source(x.source)}</small></li>`;
    return `    <details class="all ${by}"><summary><b>${name}</b> ${mine.length} checks</summary><ul>${mine.map(row).join('')}</ul></details>`;
  })
  .join('\n');

const facts = {
  options: options.map(([a, b]) => `<tr><th scope="row"><code>${safe(a)}</code></th><td>${safe(b)}</td></tr>`).join('\n'),
  rules,
  version,
  checks: parts.RULE_IDS.length,
  planted: rows.length,
  ours: n((r) => hit(r, 'critwall')),
  axe: n((r) => hit(r, 'axe')),
  both: n((r) => place(r) === 0),
  onlyOurs: n((r) => place(r) === 1),
  onlyAxe: n((r) => place(r) === 2),
  neither: n((r) => place(r) === 3),
  tuned: tuned.filter((r) => hit(r, 'critwall')).length,
  axeVersion: read('bench/frozen.json').axe,
  goodPages: good.length,
  reportsOurs: reports('critwall').length,
  falseOurs: reports('critwall').filter((s) => !s.true).length,
  reportsAxe: reports('axe').length,
  falseAxe: reports('axe').filter((s) => !s.true).length,
  'key.both': key('both'),
  'key.ours': key('ours'),
  'key.axe': key('axe'),
  'key.neither': key('neither'),
  pins: `<div class="board" aria-hidden="true">${board}</div>`,
  ...Object.fromEntries(parts.ORDER.map((by) => [`pen.${by}`, parts.pen(by)])),
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
cpSync('site/fonts', `${out}/fonts`, { recursive: true });
cpSync('site/sheets', `${out}/sheets`, { recursive: true, filter: (f) => !f.endsWith('.json') });
cpSync('site/stills', `${out}/stills`, { recursive: true });
cpSync('site/report.webp', `${out}/report.webp`);
cpSync('site/icon.svg', `${out}/icon.svg`);
writeFileSync(
  `${out}/index.html`,
  readFileSync('site/index.html', 'utf8').replace(/\{\{([\w.]+)\}\}/g, (_, k) => {
    if (facts[k] === undefined) throw new Error(`No fact called ${k}`);
    return String(facts[k]);
  }),
);
await build({
  stdin: {
    contents: faces((f) => `fonts/${f}.woff2`) + readFileSync('src/report/wall.css', 'utf8') + readFileSync('site/style.css', 'utf8'),
    loader: 'css',
    resolveDir: 'site',
  },
  external: ['*.woff2'],
  outfile: `${out}/style.css`,
  bundle: true,
  minify: true,
});
await build({
  entryPoints: ['site/wall.ts'],
  outdir: out,
  splitting: true,
  chunkNames: '[name]-[hash]',
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['chrome110', 'firefox115', 'safari16'],
  loader: { '.html': 'text' },
  define: { __VERSION__: JSON.stringify(version) },
});

// The film and its captions, as they are in the repository.
for (const [from, to] of [
  ['critwall.mp4', 'critwall.mp4'],
  ['poster.jpg', 'film.jpg'],
  ['critwall.vtt', 'critwall.vtt'],
])
  cpSync(`promo/film/${from}`, `${out}/${to}`);

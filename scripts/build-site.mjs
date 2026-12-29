// Builds the website into dist-site. Every number on it is read from the published results.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { faces } from './assets.mjs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const out = 'dist-site';
const { version } = read('package.json');

const { parts } = await (async () => {
  const r = await build({
    stdin: { contents: "export { pen, ORDER } from './src/report/marks.ts'; export { RULE_IDS } from './src/rules.ts';", resolveDir: '.', loader: 'ts' },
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
const facts = {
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
  outfile: `${out}/wall.js`,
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

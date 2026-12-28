// What a report and the website share: the stylesheet of the wall, its letters, and the small script behind it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
export const FONTS = [
  ['Routed Gothic Wide', 'routed-gothic-wide', '400'],
  ['Atkinson Hyperlegible Next Variable', 'atkinson-next', '200 800'],
  ['Atkinson Hyperlegible Mono Variable', 'atkinson-mono', '200 800'],
];
export const faces = (src) =>
  FONTS.map(([name, file, weight]) => `@font-face{font-family:"${name}";src:url(${src(file)}) format("woff2");font-weight:${weight};font-display:swap}`).join(
    '',
  );

export function reportAssets() {
  const js = buildSync({ entryPoints: [at('src/report/entry.ts')], bundle: true, write: false, format: 'iife', target: 'chrome110', minify: true });
  const css = buildSync({
    stdin: { contents: readFileSync(at('src/report/wall.css'), 'utf8') + readFileSync(at('src/report/report.css'), 'utf8'), loader: 'css' },
    write: false,
    minify: true,
  });
  const inline = (file) => `data:font/woff2;base64,${readFileSync(at(`site/fonts/${file}.woff2`)).toString('base64')}`;
  return { css: faces(inline) + css.outputFiles[0].text.trim(), js: js.outputFiles[0].text.trim() };
}

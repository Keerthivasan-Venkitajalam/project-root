// Bundles the command line and the MCP server into dist/cli.mjs. Only playwright-core stays outside.
import { chmodSync, readFileSync, rmSync } from 'node:fs';
import { build, buildSync } from 'esbuild';
import { reportAssets } from './assets.mjs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const inPage = buildSync({ entryPoints: ['src/page/install.ts'], bundle: true, write: false, format: 'iife', target: 'chrome110', minify: true }).outputFiles[0]
  .text;

rmSync('dist', { recursive: true, force: true });
await build({
  entryPoints: { cli: 'src/main.ts' },
  outdir: 'dist',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  splitting: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  external: ['playwright-core', 'esbuild'],
  define: { __VERSION__: JSON.stringify(version), __PAGE__: JSON.stringify(inPage), __REPORT__: JSON.stringify(reportAssets()) },
  banner: { js: "import { createRequire as __cr } from 'node:module';\nconst require = __cr(import.meta.url);" },
  logLevel: 'info',
});
chmodSync('dist/cli.mjs', 0o755);

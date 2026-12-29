// Puts the finished tool, and nothing else, on the branch `run`. That is what `npx github:…/critwall#run` fetches:
// the repository itself is large, because it keeps its films. Commits locally and does not push.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const index = resolve('.git', 'run-index');
const git = (args, input) =>
  execFileSync('git', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, GIT_INDEX_FILE: index } }).trim();
const known = (ref) => {
  try {
    return execFileSync('git', ['rev-parse', '--verify', '--quiet', ref], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
};

const { devDependencies: _, scripts: __, files: ___, ...pkg } = JSON.parse(readFileSync('package.json', 'utf8'));
const files = [
  ['100644', 'package.json', `${JSON.stringify(pkg, null, 2)}\n`],
  ['100644', 'LICENSE', readFileSync('LICENSE')],
  [
    '100644',
    'README.md',
    'The finished critwall and nothing else, made from `main`. Do not edit it here.\n\n```bash\nnpx github:Keerthivasan-Venkitajalam/critwall#run https://example.org\n```\n\nEverything about it: https://github.com/Keerthivasan-Venkitajalam/critwall\n',
  ],
  ...readdirSync('dist').map((f) => [f === 'cli.mjs' ? '100755' : '100644', `dist/${f}`, readFileSync(join('dist', f))]),
];

rmSync(index, { force: true });
for (const [mode, path, body] of files) git(['update-index', '--add', '--cacheinfo', `${mode},${git(['hash-object', '-w', '--stdin'], body)},${path}`]);
const tree = git(['write-tree']);
rmSync(index, { force: true });

const parent = known('refs/remotes/origin/run') || known('refs/heads/run');
if (parent && known(`${parent}^{tree}`) === tree) console.log('The branch run is up to date.');
else {
  const from = known('HEAD').slice(0, 7);
  const commit = git(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', `critwall ${pkg.version}, built from ${from}`]);
  git(['update-ref', 'refs/heads/run', commit]);
  console.log(`run is now ${commit.slice(0, 7)}, built from ${from}.`);
}

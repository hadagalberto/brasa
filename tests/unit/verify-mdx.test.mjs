/**
 * P2-6 — `npm run verify:mdx` rejects a code fence that Prettier reflowed
 * onto one line. The broken line is the one quoted in the plan, copied from
 * the Deployment page as it shipped at 9a56091; the expected file and line
 * numbers are written by hand.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, test } from 'node:test';

const SCRIPT = resolve('scripts/verify-mdx.mjs');
const REFLOWED =
  '```bash SITE_URL=https://username.github.io/repo-name PAGES_BASE_PATH=/repo-name ``` The';

const dirs = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

function run(files) {
  mkdirSync('tmp', { recursive: true });
  const root = mkdtempSync(resolve('tmp/brasa-mdx-'));
  dirs.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return spawnSync(process.execPath, [SCRIPT], {
    cwd: root,
    encoding: 'utf8',
    timeout: 10_000,
    maxBuffer: 64 * 1024,
  });
}

const page = (...body) => ['---', 'title: Deployment', '---', '', ...body, ''].join('\n');

test('a fence reflowed after other text fails, naming file and line', () => {
  const result = run({
    'src/content/docs/deployment.mdx': page('<Fragment slot="tab-1">', REFLOWED, '</Fragment>'),
    'src/content/docs/pt-br/deployment.md': page('Texto.', '', REFLOWED),
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /2 problem\(s\)/);
  assert.match(
    result.stderr,
    /src\/content\/docs\/deployment\.mdx:6 — code fence after other text/,
  );
  // Plain .md files are content too (P2-10) and get the same check.
  assert.match(result.stderr, /src\/content\/docs\/pt-br\/deployment\.md:7 — code fence/);
});

test('fences on their own lines pass', () => {
  const result = run({
    'src/content/docs/deployment.mdx': page(
      '<Fragment slot="tab-1">',
      '',
      '```bash',
      'SITE_URL=https://username.github.io/repo-name',
      '```',
      '',
      '</Fragment>',
    ),
    'src/content/blog/post.md': page('Inline `code` is fine.', '', '````md', '```js', '````'),
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /valid in 2 file\(s\)/);
});

test('inline code spans, nested example fences and YAML block scalars remain valid', () => {
  // https://spec.commonmark.org/0.31.2/#fenced-code-blocks and #code-spans
  // https://yaml.org/spec/1.2.2/#81-block-scalar-styles
  const result = run({
    'src/content/docs/example.mdx': [
      '---',
      'title: Example',
      'description: |',
      '  ---',
      '  still part of the description',
      '---',
      'Write ``` literal ` characters ``` inline.',
      '~~~~md',
      'It is legal to show a malformed fence literally: ```sh example ```',
      '~~~~',
    ].join('\n'),
  });
  assert.equal(result.status, 0, result.stderr);
});

test('many malformed examples produce bounded diagnostics', () => {
  const result = run({
    'src/content/docs/example.mdx': page(...Array(400).fill(REFLOWED)),
  });
  assert.equal(result.status, 1, result.error?.message);
  assert.match(result.stderr, /400 problem\(s\)/);
  assert.match(result.stderr, /380 more/);
  assert.ok(result.stderr.length < 4096);
});

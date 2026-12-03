/**
 * P2-11 — `npm run reset` keeps one example of each content kind per locale
 * and removes the demo suite. Runs the real script against a synthetic tree;
 * the expected survivors are listed by hand.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { afterEach, test } from 'node:test';

const SCRIPT = resolve('scripts/clean-demo.mjs');
const POST = 'deploy-previews-are-the-prs-missing-half.mdx';

const TREE = [
  `src/content/blog/${POST}`,
  'src/content/blog/other-post.mdx',
  'src/content/blog/plain.md',
  `src/content/blog/pt-br/${POST}`,
  'src/content/blog/pt-br/other-post.mdx',
  'src/content/authors/hadjunior.json',
  'src/content/authors/someone.json',
  'src/content/authors/pt-br/hadjunior.json',
  'src/content/authors/pt-br/someone.json',
  'src/content/docs/installation.mdx',
  'src/content/docs/components.mdx',
  'src/content/docs/pt-br/installation.mdx',
  'src/content/docs/pt-br/components.mdx',
  'src/content/changelog/0.9.0.json',
  'src/content/changelog/0.10.0.json',
  'src/content/changelog/0.2.0.json',
  'src/content/changelog/pt-br/0.9.0.json',
  'src/content/changelog/pt-br/0.10.0.json',
  'tests/demo/home.spec.ts',
  'tests/__screenshots__/demo/visual.spec.ts/home-375-dark-linux.png',
  'tests/theme/a11y.spec.ts',
  'SPEC.md',
  'CHANGELOG.md',
  'docs/IMPROVEMENTS-2026-12.md',
  'README.md',
];

// A kept doc that links to removed pages, the way the demo installation page
// does (inline Markdown link + a "Next steps" <Cards> section via docLink).
const INSTALLATION = [
  '---',
  'title: Installation',
  '---',
  '',
  'Read [the components](/docs/components#cards) and [this page](/docs/installation).',
  '',
  '## Scripts',
  '',
  'Run the build.',
  '',
  '## Next steps',
  '',
  "<Cards items={[{ title: 'Components', href: docLink('components') }]} />",
  '',
].join('\n');

const dirs = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'brasa-reset-'));
  dirs.push(root);
  for (const file of TREE) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), file.endsWith('installation.mdx') ? INSTALLATION : '{}');
  }
  return root;
}

function files(root, dir = root) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? files(root, path)
      : [relative(root, path).split(sep).join('/')];
  });
}

function reset(root, ...args) {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test('reset keeps one post, author, doc and the newest release per locale', () => {
  const root = fixture();
  reset(root);
  assert.deepEqual(files(root).sort(), [
    'README.md',
    'src/content/authors/hadjunior.json',
    'src/content/authors/pt-br/hadjunior.json',
    `src/content/blog/${POST}`,
    `src/content/blog/pt-br/${POST}`,
    // 0.10.0 is newer than 0.9.0: versions compare numerically, not as text.
    'src/content/changelog/0.10.0.json',
    'src/content/changelog/pt-br/0.10.0.json',
    'src/content/docs/installation.mdx',
    'src/content/docs/pt-br/installation.mdx',
    'tests/theme/a11y.spec.ts',
  ]);
});

test('kept pages stop linking to removed ones', () => {
  const root = fixture();
  reset(root);
  const text = readFileSync(join(root, 'src/content/docs/installation.mdx'), 'utf8');
  assert.equal(
    text,
    [
      '---',
      'title: Installation',
      '---',
      '',
      'Read the components and [this page](/docs/installation).',
      '',
      '## Scripts',
      '',
      'Run the build.',
      '',
    ].join('\n'),
  );
});

test('--dry lists the files but deletes nothing', () => {
  const root = fixture();
  const out = reset(root, '--dry');
  assert.equal(files(root).length, TREE.length);
  assert.match(out, /Would remove 15 demo file\(s\)/);
  assert.match(out, /src\/content\/blog\/plain\.md/);
  assert.match(out, /tests\/demo\//);
  assert.match(out, /- SPEC\.md$/m);
  assert.match(out, /- docs\/$/m);
});

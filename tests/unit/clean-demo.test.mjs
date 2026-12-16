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
  symlinkSync,
  writeFileSync,
} from 'node:fs';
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

// The maintainer's author profile (the identifying fields of the demo's
// hadjunior.json, inlined because a reset project no longer has that file)
// and a post that names that author, so the reset is checked against the
// strings it must remove.
const maintainer = (extra) =>
  JSON.stringify({
    name: 'Hadagalberto Junior',
    role: 'Creator of Brasa',
    bio: 'Builds themes and tooling.',
    location: 'São Paulo, Brazil',
    links: [{ label: 'GitHub', href: 'https://github.com/hadagalberto', icon: 'github' }],
    ...extra,
  });
const REAL_AUTHOR = {
  'src/content/authors/hadjunior.json': maintainer({}),
  'src/content/authors/pt-br/hadjunior.json': maintainer({ lang: 'pt-br' }),
};
const POST_BODY = [
  '---',
  'title: A post',
  'author: hadjunior',
  'featured: true',
  '---',
  '',
  'Body.',
  '',
].join('\n');

function content(file) {
  if (file.endsWith('installation.mdx')) return INSTALLATION;
  if (REAL_AUTHOR[file] !== undefined) return REAL_AUTHOR[file];
  if (file.endsWith(POST)) return POST_BODY;
  return '{}';
}

function fixture() {
  mkdirSync('tmp', { recursive: true });
  const root = mkdtempSync(resolve('tmp/brasa-reset-'));
  dirs.push(root);
  for (const file of TREE) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content(file));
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

function runReset(root, ...args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 10_000,
    maxBuffer: 64 * 1024,
  });
}

function reset(root, ...args) {
  const result = runReset(root, ...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test('reset rejects linked locale directories before removing any files', () => {
  const root = fixture();
  const outside = mkdtempSync(resolve('tmp/brasa-reset-target-'));
  dirs.push(outside);
  const sentinel = join(outside, 'keep.mdx');
  writeFileSync(sentinel, 'Synthetic external content');
  symlinkSync(outside, join(root, 'src/content/blog/linked'), 'junction');

  // A directory junction resolves against its target even when joined below
  // the reset root. The reset must stop before changing either real directory.
  const result = runReset(root);
  assert.equal(result.status, 1, result.error?.message ?? result.stdout);
  assert.match(result.stderr, /symbolic link/);
  assert.equal(readFileSync(sentinel, 'utf8'), 'Synthetic external content');
  assert.equal(readFileSync(join(root, 'src/content/blog/other-post.mdx'), 'utf8'), '{}');
});

test('reset retains the latest available changelog entry for each locale', () => {
  const root = fixture();
  rmSync(join(root, 'src/content/changelog/pt-br/0.10.0.json'));
  reset(root);
  // The empty translation for 0.10.0 cannot make 0.9.0 disappear.
  assert.equal(readFileSync(join(root, 'src/content/changelog/pt-br/0.9.0.json'), 'utf8'), '{}');
});

test('reset keeps one post, author, doc and the newest release per locale', () => {
  const root = fixture();
  reset(root);
  assert.deepEqual(files(root).sort(), [
    'README.md',
    // CORRECTED for the 2026-12 review finding (maintainer profile after
    // reset): the kept author is a neutral placeholder, not hadjunior.
    'src/content/authors/pt-br/your-name.json',
    'src/content/authors/your-name.json',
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
  // CORRECTED for the 2026-12 review finding: 17 = the 15 demo files plus the
  // two hadjunior.json profiles, which the placeholder author now replaces.
  assert.match(out, /Would remove 17 demo file\(s\)/);
  assert.match(out, /src\/content\/authors\/hadjunior\.json/);
  assert.match(out, /Would create .*src\/content\/authors\/your-name\.json/s);
  assert.match(out, /src\/content\/blog\/plain\.md/);
  assert.match(out, /tests\/demo\//);
  assert.match(out, /- SPEC\.md$/m);
  assert.match(out, /- docs\/$/m);
});

test('reset replaces the maintainer profile with a neutral placeholder author', () => {
  const root = fixture();
  reset(root);
  const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
  const en = read('src/content/authors/your-name.json');
  const pt = read('src/content/authors/pt-br/your-name.json');
  // Hand-written expectations. The authors schema in src/content.config.ts is
  // strict: name, role and bio are non-empty strings, location is optional,
  // links default to [], and lang is set only outside the default locale
  // (as in the real pt-br profile).
  assert.equal(en.name, 'Your Name');
  assert.equal(pt.name, 'Seu Nome');
  assert.equal(en.lang, undefined);
  assert.equal(pt.lang, 'pt-br');
  for (const profile of [en, pt]) {
    assert.deepEqual(
      Object.keys(profile).sort(),
      ['bio', 'lang', 'links', 'name', 'role'].filter(
        (key) => key !== 'lang' || profile.lang !== undefined,
      ),
    );
    assert.ok(profile.role.length > 0 && profile.bio.length > 0);
    assert.deepEqual(profile.links, []);
  }
  // The kept post (both locales) points at the placeholder id.
  for (const post of [`src/content/blog/${POST}`, `src/content/blog/pt-br/${POST}`]) {
    assert.match(readFileSync(join(root, post), 'utf8'), /^author: your-name$/m, post);
  }
  // No survivor under src/content names the maintainer.
  for (const file of files(root).filter((path) => path.startsWith('src/content/'))) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const needle of ['hadjunior', 'hadagalberto', 'Hadagalberto', 'São Paulo']) {
      assert.ok(!text.includes(needle), `${file} still contains ${needle}`);
    }
  }
});

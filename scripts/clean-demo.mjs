/**
 * `npm run reset` — strip the demo content down to one example of each kind
 * so a new site starts from a clean slate (P2-11).
 *
 * Kept (both locales):
 *   - blog:      deploy-previews-are-the-prs-missing-half (the featured post)
 *   - authors:   none of the demo profiles; a neutral placeholder
 *                `your-name` replaces the maintainer's own profile, and the
 *                kept post's `author:` points at it
 *   - docs:      installation (the page the home, pricing and 404 CTAs link to)
 *   - changelog: the newest release
 * Removed: every other post, author, doc page and release, the demo test
 * suite in tests/demo/ and its visual baselines (they assert the demo copy
 * you are deleting), and the theme's own SPEC.md, CHANGELOG.md and docs/.
 * The theme suite (`npm run test:theme`) keeps working.
 *
 * Usage: npm run reset            (asks nothing; prints what it removed)
 *        npm run reset -- --dry   (only lists what would be removed)
 */
import { existsSync, lstatSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const dry = process.argv.includes('--dry');

const KEEP = {
  'src/content/blog': ['deploy-previews-are-the-prs-missing-half.mdx'],
  // Every demo profile goes, the maintainer's included; PLACEHOLDER_AUTHOR
  // is written in its place below.
  'src/content/authors': [],
  'src/content/docs': ['installation.mdx'],
  'src/content/changelog': [],
};
const DEMO_FILES = ['tests/demo', 'tests/__screenshots__/demo', 'docs', 'SPEC.md', 'CHANGELOG.md'];

function checkedStat(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink()) {
    console.error(`Reset cannot follow a symbolic link: ${relative(ROOT, path)}`);
    process.exit(1);
  }
  return stat;
}

function newestRelease(files) {
  const versions = files.filter((name) => name.endsWith('.json'));
  const parse = (name) =>
    name
      .replace(/\.json$/, '')
      .split('.')
      .map(Number);
  versions.sort((a, b) => {
    const [x, y] = [parse(a), parse(b)];
    for (let index = 0; index < 3; index += 1) {
      if (x[index] !== y[index]) return (y[index] ?? 0) - (x[index] ?? 0);
    }
    return 0;
  });
  return versions[0];
}

/** Id (file name) of the author a reset site starts with. */
const PLACEHOLDER_ID = 'your-name';

/** Placeholder profile per locale folder; other locales get the English text. */
function placeholderAuthor(locale) {
  const file = ['src/content/authors', locale, `${PLACEHOLDER_ID}.json`].filter(Boolean).join('/');
  const profile =
    locale === 'pt-br'
      ? {
          name: 'Seu Nome',
          role: 'Autor(a)',
          bio: `Perfil provisório criado por npm run reset. Troque nome, função e bio em ${file}.`,
        }
      : {
          name: 'Your Name',
          role: 'Author',
          bio: `Placeholder profile created by npm run reset. Replace the name, role and bio in ${file}.`,
        };
  // The authors schema is strict: lang only outside the default locale (the
  // root folder), links default to an empty list.
  return { ...profile, links: [], ...(locale ? { lang: locale } : {}) };
}

if (!existsSync(join(ROOT, 'src/content/blog'))) {
  console.error('Run `npm run reset` from the project root.');
  process.exit(1);
}

// Resolve each path component before touching its descendants, including
// directory junctions on Windows. Preflight every target before removing any.
for (const path of ['src', 'src/content', 'tests', 'tests/__screenshots__', ...DEMO_FILES]) {
  checkedStat(join(ROOT, path));
}
const collections = Object.entries(KEEP).map(([dir, keep]) => {
  const path = join(ROOT, dir);
  checkedStat(path);
  const folders = [path];
  for (const name of readdirSync(path)) {
    const child = join(path, name);
    if (checkedStat(child)?.isDirectory()) folders.push(child);
  }
  const entries = folders.map((folder) => {
    const files = readdirSync(folder).filter(
      (name) => !checkedStat(join(folder, name))?.isDirectory(),
    );
    const names = dir === 'src/content/changelog' ? [newestRelease(files)] : keep;
    return { folder, files, names };
  });
  return { dir, entries };
});

const removed = [];
const kept = [];
for (const { entries } of collections) {
  for (const { folder, files, names } of entries) {
    for (const name of files) {
      const path = join(folder, name);
      if (names.includes(name)) {
        kept.push(path);
        continue;
      }
      removed.push(relative(ROOT, path));
      if (!dry) rmSync(path);
    }
  }
}

// The maintainer's profile is replaced, not kept: write the placeholder in
// every authors folder (one per locale) and point the kept posts at it.
const created = [];
const authorsDir = 'src/content/authors';
const authorFolders = collections.find(({ dir }) => dir === authorsDir).entries;
for (const { folder } of authorFolders) {
  const locale = relative(join(ROOT, authorsDir), folder);
  const path = join(folder, `${PLACEHOLDER_ID}.json`);
  created.push(relative(ROOT, path));
  kept.push(path);
  if (!dry) writeFileSync(path, `${JSON.stringify(placeholderAuthor(locale), null, 2)}\n`);
}

// The kept pages must not link to what was just removed (the link crawler in
// `npm run test:theme` would fail): inline Markdown links to a removed post
// or doc become plain text, and a `## ` section whose cards point at a
// removed doc through docLink('slug') is dropped ("Next steps" lists).
const gone = { blog: new Set(), docs: new Set() };
for (const path of removed) {
  const match = path
    .split(sep)
    .join('/')
    .match(/^src\/content\/(blog|docs)\/(?:[^/]+\/)?([^/]+)\.mdx?$/);
  if (match) gone[match[1]].add(match[2]);
}
const isGone = (kind, slug) => gone[kind].has(slug.replace(/[/#?].*$/, ''));
const edited = [];
for (const path of kept.filter((file) => /\.mdx?$/.test(file))) {
  const before = readFileSync(path, 'utf8');
  // Every demo author was removed, so a kept post's frontmatter `author:`
  // now names the placeholder.
  let text = before.replace(/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/, (frontmatter) =>
    frontmatter.replace(/^(author:[ \t]*)[^\r\n]*$/m, `$1${PLACEHOLDER_ID}`),
  );
  text = text.replace(
    /\[([^\]]+)\]\(\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(blog|docs)\/([^)\s]+)\)/g,
    (link, label, kind, slug) => (isGone(kind, slug) ? label : link),
  );
  const sections = text.split(/(?=^## )/m);
  text = sections
    .filter((section, index) => {
      if (index === 0 || !section.startsWith('## ')) return true;
      const refs = [...section.matchAll(/docLink\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
      return !refs.some((slug) => isGone('docs', slug));
    })
    .join('')
    .replace(/\n+$/, '\n');
  if (text !== before) {
    edited.push(relative(ROOT, path));
    if (!dry) writeFileSync(path, text);
  }
}

// The demo suite and its visual baselines assert the copy being deleted, and
// the theme's own spec, changelog and review notes describe Brasa, not your
// site (the template has no ignore list, so they arrive with every scaffold).
for (const dir of DEMO_FILES) {
  const stat = checkedStat(join(ROOT, dir));
  if (!stat) continue;
  removed.push(stat.isDirectory() ? `${dir}/` : dir);
  if (!dry) rmSync(join(ROOT, dir), { recursive: true, force: true });
}

console.log(`${dry ? 'Would remove' : 'Removed'} ${removed.length} demo file(s):`);
for (const path of removed) console.log(`  - ${path.split(sep).join('/')}`);
console.log(`${dry ? 'Would create' : 'Created'} ${created.length} placeholder author file(s):`);
for (const path of created) console.log(`  + ${path.split(sep).join('/')}`);
if (edited.length > 0) {
  console.log(
    `${dry ? 'Would update' : 'Updated'} ${edited.length} kept file(s) (author, links to removed pages):`,
  );
  for (const path of edited) console.log(`  ~ ${path.split(sep).join('/')}`);
}
console.log(
  dry
    ? 'Nothing was deleted (--dry).'
    : `Kept one blog post, docs page and release per locale, and created the placeholder author "${PLACEHOLDER_ID}". Edit them, then run \`npm run build && npm run test:theme\`.`,
);

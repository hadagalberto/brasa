/**
 * `npm run reset` — strip the demo content down to one example of each kind
 * so a new site starts from a clean slate (P2-11).
 *
 * Kept (both locales):
 *   - blog:      deploy-previews-are-the-prs-missing-half (the featured post)
 *   - authors:   hadjunior (its author)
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
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const dry = process.argv.includes('--dry');

const KEEP = {
  'src/content/blog': ['deploy-previews-are-the-prs-missing-half.mdx'],
  'src/content/authors': ['hadjunior.json'],
  'src/content/docs': ['installation.mdx'],
  'src/content/changelog': [],
};

function newestRelease(dir) {
  const versions = readdirSync(dir).filter((name) => name.endsWith('.json'));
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

if (!existsSync(join(ROOT, 'src/content/blog'))) {
  console.error('Run `npm run reset` from the project root.');
  process.exit(1);
}

const latest = newestRelease(join(ROOT, 'src/content/changelog'));
if (latest) KEEP['src/content/changelog'] = [latest];

const removed = [];
const kept = [];
for (const [dir, keep] of Object.entries(KEEP)) {
  // Each collection keeps the same file name in every locale folder.
  const folders = [
    dir,
    ...readdirSync(join(ROOT, dir))
      .filter((name) => statSync(join(ROOT, dir, name)).isDirectory())
      .map((name) => join(dir, name)),
  ];
  for (const folder of folders) {
    for (const name of readdirSync(join(ROOT, folder))) {
      const path = join(ROOT, folder, name);
      if (statSync(path).isDirectory()) continue;
      if (keep.includes(name)) {
        kept.push(path);
        continue;
      }
      removed.push(relative(ROOT, path));
      if (!dry) rmSync(path);
    }
  }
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
  let text = before.replace(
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
for (const dir of ['tests/demo', 'tests/__screenshots__/demo', 'docs', 'SPEC.md', 'CHANGELOG.md']) {
  if (!existsSync(join(ROOT, dir))) continue;
  removed.push(statSync(join(ROOT, dir)).isDirectory() ? `${dir}/` : dir);
  if (!dry) rmSync(join(ROOT, dir), { recursive: true, force: true });
}

console.log(`${dry ? 'Would remove' : 'Removed'} ${removed.length} demo file(s):`);
for (const path of removed) console.log(`  - ${path.split(sep).join('/')}`);
if (edited.length > 0) {
  console.log(
    `${dry ? 'Would unlink' : 'Unlinked'} removed pages in ${edited.length} kept file(s):`,
  );
  for (const path of edited) console.log(`  ~ ${path.split(sep).join('/')}`);
}
console.log(
  dry
    ? 'Nothing was deleted (--dry).'
    : 'Kept one blog post, author, docs page and release per locale. Edit them, then run `npm run build && npm run test:theme`.',
);

/**
 * Template scenario A (P2-11): what a new user does in the first hour.
 *   1. rename the site to "Acme";
 *   2. delete every blog post but one (all of pt-br included);
 *   3. change the footer columns (one of the three, plus a new one).
 * Then `npm run build && npm run test:theme` must still pass. CI runs this
 * in a throwaway checkout; locally, run it in a scratch copy, never in the
 * working tree you want to keep.
 *
 * Usage: node tests/variants/acme-scenario.mjs [project-root]
 */
import { appendFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const KEEP = 'deploy-previews-are-the-prs-missing-half.mdx';

const blog = join(root, 'src/content/blog');
for (const name of readdirSync(blog)) {
  const path = join(blog, name);
  if (name === KEEP && statSync(path).isFile()) continue;
  rmSync(path, { recursive: true, force: true });
}

// Config edits go through the exported object, exactly like a user editing
// the literal: the theme must read every value from it.
appendFileSync(
  join(root, 'src/brasa.config.ts'),
  `
// --- template scenario A (tests/variants/acme-scenario.mjs) ---
brasa.site.name = 'Acme';
brasa.footer.columns = [
  brasa.footer.columns[0]!,
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
  },
];
`,
);
console.log(`Scenario A applied to ${root}: site "Acme", 1 blog post, 2 footer columns.`);

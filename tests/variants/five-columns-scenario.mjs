/**
 * Template scenario C (P2-7): a site with five footer link columns, set in
 * the config the way a user would. `npm run build && npm run test:theme` must
 * pass: the theme layout suite checks that every configured column shares
 * one row at 1440 px and stacks without overflow at 375 px. CI runs this in
 * a throwaway checkout; locally, run it in a scratch copy.
 *
 * Usage: node tests/variants/five-columns-scenario.mjs [project-root]
 */
import { appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');

appendFileSync(
  join(root, 'src/brasa.config.ts'),
  `
// --- template scenario C (tests/variants/five-columns-scenario.mjs) ---
brasa.footer.columns = [
  ...brasa.footer.columns,
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    title: 'More',
    links: [{ label: 'Pricing', href: '/pricing' }],
  },
].slice(0, 5);
`,
);
console.log(`Scenario C applied to ${root}: 5 footer columns.`);

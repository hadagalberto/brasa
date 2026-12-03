/**
 * P1-1 — every internal URL in the built site starts with the deploy base and
 * resolves to a file, and every `#fragment` exists on its target page.
 *
 * Run after a build: `npm run build && npm run test:links`. CI runs it after
 * the `/` build, the `/brasa` build and the features-off build.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { crawlDist, formatProblems } from './lib/dist.mjs';
import { BASE, DIST, SITE } from './lib/env.mjs';

test(`dist links resolve under base "${BASE}" for ${SITE}`, () => {
  assert.ok(existsSync(DIST), `${DIST} does not exist — run the build first`);
  const { problems, checked, files } = crawlDist({ dist: DIST, base: BASE, site: SITE });
  // Hand-derived floor: even the features-off build has the home, pricing,
  // about, contact, styleguide and legal pages in two locales, each with
  // dozens of internal links. A tiny count means the crawler saw nothing.
  assert.ok(files >= 10, `only ${files} files crawled`);
  assert.ok(checked >= 200, `only ${checked} internal URLs checked`);
  assert.equal(problems.length, 0, `broken internal URLs:\n${formatProblems(problems)}`);
});

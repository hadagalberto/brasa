/**
 * P2-10 — the build ships a sitemap and a robots.txt that points at it.
 * Expected URLs are assembled here from SITE_URL and PAGES_BASE_PATH (the
 * inputs the build received), not read back from the output.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { normalizeBase, resolveFile } from './lib/dist.mjs';
import { BASE, DIST, SITE } from './lib/env.mjs';

const PREFIX = `${new URL(SITE).origin}${normalizeBase(BASE)}/`;

function locs(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

test('robots.txt names the absolute, base-aware sitemap index', () => {
  const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
  const lines = robots.split('\n').map((line) => line.trim());
  assert.ok(lines.includes(`Sitemap: ${PREFIX}sitemap-index.xml`), robots);
});

test('the sitemap index exists and lists sitemaps under the base', () => {
  const index = join(DIST, 'sitemap-index.xml');
  assert.ok(existsSync(index), 'dist/sitemap-index.xml is missing');
  const children = locs(readFileSync(index, 'utf8'));
  assert.ok(children.length >= 1);
  for (const child of children) {
    assert.ok(child.startsWith(PREFIX), `${child} is outside ${PREFIX}`);
    const file = resolveFile(DIST, new URL(child).pathname.slice(normalizeBase(BASE).length));
    assert.ok(file, `${child} does not exist in dist`);
  }
});

test('every sitemap <loc> is a real page under the base, never the 404', () => {
  const files = readdirSync(DIST).filter((name) => /^sitemap-\d+\.xml$/.test(name));
  assert.ok(files.length >= 1, 'no sitemap-N.xml files');
  const pages = files.flatMap((name) => locs(readFileSync(join(DIST, name), 'utf8')));
  // Hand-derived floor: home, pricing, about, contact, styleguide and the
  // legal pages exist in every configuration, in two locales.
  assert.ok(pages.length >= 10, `only ${pages.length} pages listed`);
  const problems = [];
  for (const page of pages) {
    if (!page.startsWith(PREFIX)) {
      problems.push(`outside base: ${page}`);
      continue;
    }
    const path = new URL(page).pathname.slice(normalizeBase(BASE).length) || '/';
    const file = resolveFile(DIST, path);
    if (!file) problems.push(`missing: ${page}`);
    else if (/(^|[\\/])404(\.html|[\\/]index\.html)$/.test(file)) problems.push(`404: ${page}`);
  }
  assert.deepEqual(problems, []);
});

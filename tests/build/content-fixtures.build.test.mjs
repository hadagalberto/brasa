/**
 * P2-10 — content features, checked on a real build of a scratch copy with the
 * fixtures in tests/fixtures/content/blog copied into src/content/blog:
 *
 * - a plain `.md` post is part of the blog collection (page + index link);
 * - a post with `cover` renders an optimized <img> (srcset with several widths,
 *   width/height, WebP/AVIF) and uses the cover as a 1200x630 PNG social card.
 *
 * Fixture front matter is the oracle: titles and paths are written by hand.
 */
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { pngSize } from '../unit/lib/dist.mjs';
import { buildIn, cleanEnv, makeScratch } from './scratch.mjs';

const FIXTURES = 'tests/fixtures/content/blog';
let root;
let dist;

before(() => {
  root = makeScratch('content-fixtures');
  for (const file of readdirSync(FIXTURES)) {
    copyFileSync(join(FIXTURES, file), join(root, 'src/content/blog', file));
  }
  buildIn(root, cleanEnv({ SITE_URL: 'https://example.com' }));
  dist = join(root, 'dist');
});

after(() => {
  if (root && !process.env.KEEP_SCRATCH) rmSync(root, { recursive: true, force: true });
});

const read = (path) => readFileSync(join(dist, path), 'utf8');

test('a plain .md post is built and listed', () => {
  const page = 'blog/fixture-plain-markdown/index.html';
  assert.ok(existsSync(join(dist, page)), `${page} was not built`);
  const html = read(page);
  assert.match(html, /<h1[^>]*>Fixture: a plain Markdown post<\/h1>/);
  assert.match(html, /<strong>plain Markdown<\/strong>/);
  assert.match(html, /<h2[^>]*>Fixture heading<\/h2>/);
  // The base-links plugin runs on .md too (root build: base is '/').
  assert.match(html, /<a href="\/docs\/installation">installation guide<\/a>/);
  // Listed with the collection: the `fixture` tag page links to it (the
  // 2020 date puts it past the first page of the main index).
  const tagPage = read('blog/tags/fixture/index.html');
  assert.ok(tagPage.includes('href="/blog/fixture-plain-markdown"'), 'not listed under its tag');
});

test('a cover renders as a responsive, optimized image', () => {
  const html = read('blog/fixture-cover/index.html');
  const img = html.match(/<img[^>]*alt="Four flat ember-coloured bands"[^>]*>/)?.[0];
  assert.ok(img, 'no <img> with the cover alt text');
  const srcset = img.match(/srcset="([^"]+)"/)?.[1] ?? '';
  const widths = new Set([...srcset.matchAll(/\s(\d+)w/g)].map((match) => Number(match[1])));
  assert.ok(widths.size >= 2, `srcset has ${widths.size} widths: ${srcset}`);
  assert.match(img, /\swidth="\d+"/);
  assert.match(img, /\sheight="\d+"/);
  const src = img.match(/\ssrc="([^"]+)"/)?.[1] ?? '';
  assert.match(`${src} ${srcset}`, /\.(webp|avif)\b/, 'cover is neither WebP nor AVIF');
});

test('the cover becomes the 1200x630 PNG social card', () => {
  const html = read('blog/fixture-cover/index.html');
  const og = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(og, 'no og:image');
  const url = new URL(og);
  assert.equal(url.origin, 'https://example.com');
  assert.match(url.pathname, /^\/_astro\/.+\.png$/);
  const file = join(dist, url.pathname);
  assert.ok(existsSync(file), `${url.pathname} is not in dist`);
  assert.deepEqual(pngSize(readFileSync(file)), { width: 1200, height: 630 });
});

test('a post with no translation switches locale to the blog index, without hreflang', () => {
  // The fixtures exist in English only, so /pt-br/blog/fixture-plain-markdown
  // is never built; linking to it would be a 404.
  const html = read('blog/fixture-plain-markdown/index.html');
  const switcher = [...html.matchAll(/<a [^>]*hreflang="pt-BR"[^>]*>/g)].map((match) => match[0]);
  assert.ok(switcher.length >= 1, 'no pt-BR switcher link');
  for (const link of switcher) assert.match(link, /href="\/pt-br\/blog"/);
  assert.doesNotMatch(html, /<link rel="alternate" hreflang="pt-BR"/);
  assert.match(
    html,
    /<link rel="alternate" hreflang="en" href="https:\/\/example\.com\/blog\/fixture-plain-markdown\/"/,
  );
});

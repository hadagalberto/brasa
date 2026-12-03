/**
 * P1-2 — every page's og:image and twitter:image resolve to a real file in
 * dist, and that file is a 1200×630 PNG (the size SEO.astro advertises in
 * og:image:width / og:image:height and the Open Graph card size).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { normalizeBase, pngSize, resolveFile, startTags, walk } from './lib/dist.mjs';
import { BASE, DIST, SITE } from './lib/env.mjs';

test('og:image and twitter:image are 1200x630 PNGs that exist', () => {
  const base = normalizeBase(BASE);
  const origin = new URL(SITE).origin;
  const pages = walk(DIST).filter(
    (file) => file.endsWith('.html') && !/[\\/]pagefind[\\/]/.test(file),
  );
  const problems = [];
  let checked = 0;
  for (const file of pages) {
    const metas = startTags(readFileSync(file, 'utf8')).filter(
      ({ name, attrs }) =>
        name === 'meta' &&
        (attrs.property === 'og:image' || attrs.name === 'twitter:image') &&
        attrs.content,
    );
    for (const { attrs } of metas) {
      checked += 1;
      const url = new URL(attrs.content, origin);
      if (url.origin !== origin || !url.pathname.startsWith(`${base}/`)) {
        problems.push(`${attrs.content} (outside site/base) in ${file}`);
        continue;
      }
      const target = resolveFile(DIST, url.pathname.slice(base.length));
      if (!target) {
        problems.push(`${attrs.content} (missing) in ${file}`);
        continue;
      }
      const size = pngSize(readFileSync(target));
      if (!size || size.width !== 1200 || size.height !== 630) {
        problems.push(`${attrs.content} is ${size ? `${size.width}x${size.height}` : 'not a PNG'}`);
      }
    }
  }
  assert.ok(checked >= 20, `only ${checked} image metas found`);
  assert.deepEqual(problems.slice(0, 40), [], `${problems.length} broken OG images`);
});

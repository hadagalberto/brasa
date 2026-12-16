/**
 * Content invariants of a built site (P1-5, P2-8).
 *
 * Always:
 * - no page links to the unrelated `discord.gg/brasa` community (P1-5);
 * - no page renders an empty list (an empty socials row used to be one).
 *
 * With BRASA_FEATURES=none (the CI "minimal" build), the disabled sections
 * are absent: no blog/docs/changelog/feed/OG/Pagefind output, no search
 * button and no script that would load Pagefind.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';

import { startTags, walk } from './lib/dist.mjs';
import { DIST } from './lib/env.mjs';

const files = existsSync(DIST) ? walk(DIST) : [];
const rel = (file) => relative(DIST, file).split(sep).join('/');
const textFiles = files.filter((file) => /\.(html|xml|json|js|css|txt)$/.test(file));
const htmlFiles = files.filter(
  (file) => file.endsWith('.html') && !rel(file).startsWith('pagefind/'),
);

/** Every JS file reachable from a page's <script src> / modulepreload. */
function loadedScripts() {
  const queue = [];
  for (const file of htmlFiles) {
    for (const { name, attrs } of startTags(readFileSync(file, 'utf8'))) {
      const src = name === 'script' ? attrs.src : name === 'link' ? attrs.href : undefined;
      if (src && /\.m?js$/.test(src))
        queue.push(join(DIST, src.replace(/^\/+/, '').replace(/^[^_]*?(?=_astro\/)/, '')));
    }
  }
  const seen = new Set();
  while (queue.length > 0) {
    const file = queue.pop();
    if (seen.has(file) || !existsSync(file)) continue;
    seen.add(file);
    const code = readFileSync(file, 'utf8');
    for (const match of code.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+\.js)["']/g)) {
      queue.push(join(dirname(file), match[1]));
    }
  }
  return [...seen];
}

test('no page links to discord.gg/brasa', () => {
  assert.ok(htmlFiles.length > 0, `no HTML in ${DIST}`);
  const offenders = textFiles.filter((file) =>
    readFileSync(file, 'utf8').includes('discord.gg/brasa'),
  );
  assert.deepEqual(offenders.map(rel), []);
});

test('no page renders an empty <ul> or <ol>', () => {
  const offenders = htmlFiles.filter((file) =>
    /<(ul|ol)\b[^>]*>\s*<\/\1>/.test(readFileSync(file, 'utf8')),
  );
  assert.deepEqual(offenders.map(rel), []);
});

test('authored JavaScript islands stay below the 3 KB gzipped budget', () => {
  // SPEC excludes Astro's ClientRouter and Expressive Code's vendor runtime
  // from the authored islands. The per-page budget still covers those scripts.
  const islands = loadedScripts().filter((file) => !/(?:ClientRouter\.|[/\\]ec\.)/.test(file));
  for (const file of islands) {
    assert.ok(gzipSync(readFileSync(file)).length < 3_000, `${rel(file)} exceeds 3 KB`);
  }
  let inlineCount = 0;
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (!body || attrs.includes('application/ld+json')) continue;
      inlineCount += 1;
      assert.ok(gzipSync(body).length < 3_000, `inline island in ${rel(file)} exceeds 3 KB`);
    }
  }
  assert.ok(islands.length + inlineCount > 0, 'the built site must contain authored script code');
});

test('the optional-feature build either serves search or omits all disabled routes and assets', () => {
  if (process.env.BRASA_FEATURES !== 'none') {
    if (htmlFiles.some((file) => readFileSync(file, 'utf8').includes('id="search-dialog"'))) {
      assert.ok(existsSync(join(DIST, 'pagefind/pagefind.js')), 'enabled search needs its index');
    } else {
      assert.ok(!existsSync(join(DIST, 'pagefind')), 'disabled search must omit its index');
    }
    return;
  }
  for (const path of [
    'blog',
    'docs',
    'changelog',
    'og',
    'pagefind',
    'rss.xml',
    'feed.json',
    'pt-br/blog',
    'pt-br/docs',
    'pt-br/changelog',
    'pt-br/rss.xml',
  ]) {
    assert.ok(!existsSync(join(DIST, path)), `${path} should not be built`);
  }
  const problems = [];
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    if (html.includes('data-search-open')) problems.push(`${rel(file)}: search button`);
    if (html.includes('id="search-dialog"')) problems.push(`${rel(file)}: search dialog`);
    if (/pagefind[/.]/.test(html)) problems.push(`${rel(file)}: Pagefind asset reference`);
    if (/<[^>]*\sdata-pagefind-/.test(html)) problems.push(`${rel(file)}: data-pagefind-* hint`);
  }
  // Astro may still emit chunks for components no page renders; only the
  // JavaScript a page actually loads (and its static/dynamic imports) counts.
  const scripts = loadedScripts();
  assert.ok(scripts.length > 0, 'no loaded scripts found: the walker is broken');
  for (const file of scripts) {
    if (readFileSync(file, 'utf8').includes('pagefind'))
      problems.push(`${rel(file)}: Pagefind loader`);
  }
  assert.deepEqual(problems, []);
});

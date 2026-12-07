/**
 * P1-3 — real builds in a child process (no pagefind, separate outDir, so the
 * `dist/` that Playwright serves is never touched).
 *
 * 1. With no SITE_URL and no provider variable the build warns about SITE_URL.
 * 2. With VERCEL_PROJECT_PRODUCTION_URL=example.vercel.app every absolute URL
 *    (canonical, hreflang, RSS <link>, JSON Feed home_page_url, og:image)
 *    starts with https://example.vercel.app/ — Vercel documents that variable
 *    as the bare production host.
 *
 * Run with `npm run test:build`; CI runs it once on Linux.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';

const ASTRO = resolve('node_modules/astro/bin/astro.mjs');
const URL_VARS = [
  'SITE_URL',
  'PAGES_BASE_PATH',
  'BASE_PATH',
  'VERCEL',
  'VERCEL_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'NETLIFY',
  'URL',
  'CF_PAGES',
  'CF_PAGES_URL',
];

/** The current environment minus every URL-related variable. PATH, HOME and
 *  (on Windows) SystemRoot must survive or Node cannot even start. */
function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of URL_VARS) delete env[key];
  return { ...env, ...extra };
}

const outDirs = [];
after(() => {
  for (const dir of outDirs) rmSync(dir, { recursive: true, force: true });
});

function build(env) {
  // Inside the repo (gitignored tmp/): Astro moves files from .astro/ into
  // outDir with rename(), which fails across drives (EXDEV on Windows).
  mkdirSync('tmp', { recursive: true });
  const outDir = resolve(mkdtempSync(join('tmp', 'build-')));
  outDirs.push(outDir);
  const result = spawnSync(process.execPath, [ASTRO, 'build', '--outDir', outDir], {
    env,
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 2 * 1024 * 1024,
  });
  const output = `${result.stdout}\n${result.stderr}`;
  assert.equal(
    result.status,
    0,
    `build failed:\n${result.error?.message ?? ''}\n${output.slice(-4000)}`,
  );
  return { outDir, output };
}

const match = (text, pattern) => {
  const found = text.match(pattern);
  assert.ok(found, `no match for ${pattern}`);
  return found[1];
};

test('a build without SITE_URL warns about SITE_URL', { timeout: 300_000 }, () => {
  const { output } = build(cleanEnv());
  assert.match(output, /WARNING: SITE_URL is not set/);
});

test('Vercel production URL flows into every absolute URL', { timeout: 300_000 }, () => {
  const { outDir, output } = build(
    cleanEnv({ VERCEL: '1', VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app' }),
  );
  assert.doesNotMatch(output, /SITE_URL is not set/);
  const prefix = 'https://example.vercel.app/';
  const html = readFileSync(join(outDir, 'index.html'), 'utf8');
  const urls = {
    canonical: match(html, /<link rel="canonical" href="([^"]+)"/),
    hreflang: match(html, /<link rel="alternate" hreflang="pt-BR" href="([^"]+)"/),
    ogImage: match(html, /<meta property="og:image" content="([^"]+)"/),
    rssLink: match(
      readFileSync(join(outDir, 'rss.xml'), 'utf8'),
      /<item>[\s\S]*?<link>([^<]+)<\/link>/,
    ),
    jsonFeedHome: JSON.parse(readFileSync(join(outDir, 'feed.json'), 'utf8')).home_page_url,
  };
  for (const [name, url] of Object.entries(urls)) {
    assert.ok(url.startsWith(prefix), `${name} = ${url}`);
  }
  // Hand-derived: the home page at base "/" is the origin plus "/".
  assert.equal(urls.canonical, 'https://example.vercel.app/');
  assert.equal(urls.hreflang, 'https://example.vercel.app/pt-br/');
});

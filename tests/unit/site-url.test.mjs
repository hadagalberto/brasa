/**
 * P1-3 — the site origin comes from SITE_URL or the deploy provider, never
 * from the theme author's domain. Expected values follow each provider's
 * documented variables:
 * - Vercel `VERCEL_PROJECT_PRODUCTION_URL` is a bare host ("example.vercel.app").
 * - Netlify sets `NETLIFY=true` and `URL` to the main site URL.
 * - Cloudflare Pages sets `CF_PAGES=1` and `CF_PAGES_URL`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FALLBACK_SITE, normalizeBasePath, resolveSite } from '../../src/lib/site-url.mjs';

test('SITE_URL wins over provider variables', () => {
  const { site, warnings } = resolveSite({
    SITE_URL: 'https://docs.example.com',
    VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app',
  });
  assert.equal(site, 'https://docs.example.com');
  assert.deepEqual(warnings, []);
});

test('Vercel production host gets a scheme', () => {
  const { site, warnings } = resolveSite({ VERCEL_PROJECT_PRODUCTION_URL: 'example.vercel.app' });
  assert.equal(site, 'https://example.vercel.app');
  assert.deepEqual(warnings, []);
});

test('Netlify URL only counts on Netlify', () => {
  assert.equal(
    resolveSite({ NETLIFY: 'true', URL: 'https://brasa.netlify.app' }).site,
    'https://brasa.netlify.app',
  );
  assert.equal(resolveSite({ URL: 'https://not-netlify.example' }).site, FALLBACK_SITE);
});

test('Cloudflare Pages URL', () => {
  assert.equal(
    resolveSite({ CF_PAGES: '1', CF_PAGES_URL: 'https://abc.brasa.pages.dev' }).site,
    'https://abc.brasa.pages.dev',
  );
});

test('no URL at all: reserved example.com fallback with a SITE_URL warning', () => {
  const { site, warnings } = resolveSite({});
  assert.equal(site, 'https://example.com');
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /SITE_URL/);
});

test('a GitHub Pages base_url with the matching base keeps only the origin', () => {
  // actions/configure-pages: base_url "https://user.github.io/repo", base_path "/repo".
  const { site, warnings } = resolveSite({
    SITE_URL: 'https://user.github.io/repo',
    PAGES_BASE_PATH: '/repo',
  });
  assert.equal(site, 'https://user.github.io');
  assert.deepEqual(warnings, []);
});

test('a SITE_URL path that disagrees with the base is flagged', () => {
  const { warnings } = resolveSite({ SITE_URL: 'https://user.github.io/repo' });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /does not match the base path/);
});

test('invalid SITE_URL throws', () => {
  assert.throws(() => resolveSite({ SITE_URL: 'not a url' }), /absolute URL/);
});

test('site configuration accepts an HTTP origin and rejects non-web origins and credentials', () => {
  // https://url.spec.whatwg.org/#origin and https://www.rfc-editor.org/rfc/rfc9110#section-4.2.4
  assert.equal(resolveSite({ SITE_URL: 'http://127.0.0.1:4321/' }).site, 'http://127.0.0.1:4321');
  for (const SITE_URL of ['file:///docs', 'ftp://example.com', 'https://fixture@example.com']) {
    assert.throws(() => resolveSite({ SITE_URL }), /HTTP or HTTPS URL without credentials/);
  }
});

test('normalizeBasePath treats empty as root', () => {
  // configure-pages reports base_path "" for a user/org site or custom domain.
  assert.equal(normalizeBasePath(''), '/');
  assert.equal(normalizeBasePath(undefined), '/');
  assert.equal(normalizeBasePath('/brasa/'), '/brasa');
});

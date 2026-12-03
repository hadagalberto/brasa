/**
 * Tests for the dist crawler itself, on a tiny synthetic site written to a
 * temp folder. The expected problems are written by hand from the fixture.
 */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

import { crawlDist, normalizeBase, pngSize } from './lib/dist.mjs';

const root = mkdtempSync(join(tmpdir(), 'brasa-crawl-'));
after(() => rmSync(root, { recursive: true, force: true }));

function write(rel, content) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

const SITE = 'https://example.org';

write(
  'index.html',
  `<!doctype html><html><head>
  <link rel="canonical" href="https://example.org/brasa/">
  <meta property="og:image" content="https://example.org/brasa/og.png">
  <script type="application/ld+json">{"@id":"https://example.org/brasa/#site","url":"https://example.org/brasa/missing-ld/"}</script>
  <script>const html = '<a href="/ignored-inside-script">';</script>
  </head><body>
  <h2 id="top">Top</h2>
  <a href="/brasa/docs">ok directory</a>
  <a href="/brasa/docs/#intro">ok fragment</a>
  <a href="/brasa/docs/#nope">missing fragment</a>
  <a href="/styleguide">outside base</a>
  <a href="/brasa/gone">404</a>
  <a href="#top">same-page ok</a>
  <a href="https://elsewhere.example/x">external</a>
  <a href="mailto:a@b.c">mail</a>
  <img src="og.png" srcset="/brasa/og.png 1x, /brasa/og-2x.png 2x" alt="">
  <!-- <a href="/brasa/commented-out"> -->
  <p id="dup"></p><p id="dup"></p>
  </body></html>`,
);
write('docs/index.html', '<html><body><h2 id="intro">Intro</h2></body></html>');
write('og.png', 'png');
write(
  'rss.xml',
  '<rss><channel><link>https://example.org/brasa/docs</link><item><link>https://example.org/blog/x</link></item></channel></rss>',
);
write(
  'feed.json',
  JSON.stringify({
    home_page_url: 'https://example.org/brasa/',
    items: [{ url: 'https://example.org/brasa/nope' }],
  }),
);

test('normalizeBase', () => {
  assert.equal(normalizeBase('/'), '');
  assert.equal(normalizeBase(''), '');
  assert.equal(normalizeBase('/brasa/'), '/brasa');
  assert.equal(normalizeBase('brasa'), '/brasa');
});

test('crawler reports exactly the hand-planted problems', () => {
  const { problems } = crawlDist({ dist: root, base: '/brasa', site: SITE });
  const got = problems.map((p) => `${p.kind} ${p.url} ${p.from}`).sort();
  const expected = [
    '404 /brasa/gone /',
    '404 /brasa/og-2x.png /',
    '404 https://example.org/brasa/missing-ld/ /',
    '404 https://example.org/brasa/nope /feed.json',
    'duplicate-id x2 #dup /',
    'missing-fragment /brasa/docs/#nope /',
    'outside-base /styleguide /',
    'outside-base https://example.org/blog/x /rss.xml',
  ].sort();
  assert.deepEqual(got, expected);
});

test('pngSize reads the IHDR chunk', () => {
  // A minimal PNG header: signature, IHDR length, "IHDR", width 1200, height 630.
  const buffer = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(1200, 16);
  buffer.writeUInt32BE(630, 20);
  assert.deepEqual(pngSize(buffer), { width: 1200, height: 630 });
  assert.equal(pngSize(Buffer.from('not a png at all, definitely not')), null);
});

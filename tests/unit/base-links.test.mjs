/**
 * P1-1 — root-relative links in Markdown and MDX content get the deploy base.
 *
 * Expected hrefs are written by hand: under base `/brasa`, the site link
 * `/docs/installation` lives at `/brasa/docs/installation`; external, fragment
 * and already-prefixed links must not change.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { markdownToHtml, mdxToJs } from 'satteri';

import { baseLinksPlugin, prefixBase } from '../../src/lib/base-links.mjs';

test('prefixBase', () => {
  assert.equal(prefixBase('/docs/installation', '/brasa'), '/brasa/docs/installation');
  assert.equal(prefixBase('/docs/installation', '/brasa/'), '/brasa/docs/installation');
  assert.equal(prefixBase('/', '/brasa'), '/brasa/');
  assert.equal(prefixBase('/brasa/docs', '/brasa'), '/brasa/docs');
  assert.equal(prefixBase('/brasa', '/brasa'), '/brasa');
  // A path that merely starts with the same letters is NOT under the base.
  assert.equal(prefixBase('/brasarium', '/brasa'), '/brasa/brasarium');
  assert.equal(prefixBase('//cdn.example.com/x', '/brasa'), '//cdn.example.com/x');
  assert.equal(prefixBase('https://example.com/x', '/brasa'), 'https://example.com/x');
  assert.equal(prefixBase('#intro', '/brasa'), '#intro');
  assert.equal(prefixBase('../x', '/brasa'), '../x');
  assert.equal(prefixBase('/docs', '/'), '/docs');
});

test('URL query and fragment delimiters do not change the base pathname', async () => {
  const { withBase } = await import('../../src/lib/with-base.ts');
  // WHATWG URL, path/query/fragment states: https://url.spec.whatwg.org/#concept-basic-url-parser
  for (const href of ['/brasa?view=list', '/brasa#intro', '/brasa?view=list#intro']) {
    assert.equal(prefixBase(href, '/brasa'), href);
    assert.equal(withBase(href, '/brasa'), href);
  }
  for (const href of ['?view=list', '#intro']) {
    assert.equal(withBase(href, '/brasa'), href);
  }
  assert.equal(withBase('/blog?view=list#intro', '/brasa'), '/brasa/blog?view=list#intro');
  assert.equal(withBase('/blog', '///'), '/blog');
});

test('Markdown fixture link renders under /brasa', () => {
  const { html } = markdownToHtml(
    '[x](/docs/installation) [ext](https://astro.build) [frag](#top) [done](/brasa/blog)',
    { hastPlugins: [baseLinksPlugin('/brasa')] },
  );
  assert.match(html, /<a href="\/brasa\/docs\/installation">x<\/a>/);
  assert.match(html, /<a href="https:\/\/astro\.build">ext<\/a>/);
  assert.match(html, /<a href="#top">frag<\/a>/);
  assert.match(html, /<a href="\/brasa\/blog">done<\/a>/);
});

test('Markdown at the root base is unchanged', () => {
  const { html } = markdownToHtml('[x](/docs/installation)', {
    hastPlugins: [baseLinksPlugin('/')],
  });
  assert.match(html, /<a href="\/docs\/installation">x<\/a>/);
});

test('Markdown and literal MDX image sources under public use the base path', () => {
  // CommonMark image destinations become img src attributes.
  // https://spec.commonmark.org/0.31.2/#images
  const plugin = baseLinksPlugin('/brasa');
  const { html } = markdownToHtml(
    '![local](/favicon.svg) ![CDN](//example.invalid/image.svg) ![relative](./picture.png)',
    { hastPlugins: [plugin] },
  );
  assert.match(html, /src="\/brasa\/favicon\.svg"/);
  assert.match(html, /src="\/\/example\.invalid\/image\.svg"/);
  assert.match(html, /src="\.\/picture\.png"/);
  const result = mdxToJs('<img src="/favicon.svg" alt="Example" />', { hastPlugins: [plugin] });
  assert.ok(String(result.code ?? result).includes('"/brasa/favicon.svg"'));
});

test('MDX fixture: Markdown links and literal JSX <a href> are prefixed', () => {
  const result = mdxToJs('[x](/docs/installation)\n\n<a href="/pricing">Pricing</a>\n', {
    hastPlugins: [baseLinksPlugin('/brasa')],
  });
  const code = String(result.code ?? result);
  assert.ok(code.includes('"/brasa/docs/installation"'), code);
  assert.ok(code.includes('"/brasa/pricing"'), code);
  assert.ok(!code.includes('"/docs/installation"'), code);
});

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
import {
  copyFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';

import { pngSize, startTags } from '../unit/lib/dist.mjs';
import {
  documentationExamples,
  installDocumentationExamples,
  validateCommandExamples,
} from './documentation.mjs';
import { buildIn, cleanEnv, makeScratch } from './scratch.mjs';

const FIXTURES = 'tests/fixtures/content/blog';
let root;
let dist;
const HEADLINE = 'Unicode 🧪 & </script><b id="fixture-marker">text</b>';
const examplePages = new Map();

before(() => {
  root = makeScratch('content-fixtures');
  for (const lang of ['en', 'pt-br']) {
    examplePages.set(lang, installDocumentationExamples(root, lang));
  }
  for (const file of readdirSync(FIXTURES)) {
    copyFileSync(join(FIXTURES, file), join(root, 'src/content/blog', file));
  }
  writeFileSync(
    join(root, 'src/content/blog/fixture-metadata.md'),
    [
      '---',
      `title: ${JSON.stringify(HEADLINE)}`,
      'description: "Résumé & café\\u0001"',
      'author: example-author',
      'tags: [fixture, constructor, 中文]',
      'pubDate: 1969-12-31T23:00:00-02:00',
      '---',
      '',
      'Synthetic content.',
    ].join('\n'),
  );
  writeFileSync(
    join(root, 'src/content/docs/fixture-tabs.mdx'),
    [
      '---',
      'title: Synthetic tabs',
      'description: Two tab lists reuse a local tab ID.',
      'group: Getting started',
      'order: 1',
      '---',
      '',
      "import { CodeTabs, Tabs } from '../../components/mdx';",
      '',
      ...['Alpha', 'Beta'].flatMap((label) => [
        `<Tabs tabs={[{ id: 'first', label: '${label}' }]}>`,
        `  <Fragment slot="first">${label} body</Fragment>`,
        '</Tabs>',
        '',
        `<CodeTabs tabs={[{ id: 'first', label: '${label}', lang: 'txt', title: 'Fixture', code: 'plain text' }]} />`,
        '',
      ]),
    ].join('\n'),
  );
  buildIn(root, cleanEnv({ SITE_URL: 'https://example.com' }));
  dist = join(root, 'dist');
});

after(() => {
  if (root && !process.env.KEEP_SCRATCH) rmSync(root, { recursive: true, force: true });
});

const read = (path) => readFileSync(join(dist, path), 'utf8');

test('tab lists can reuse local labels without duplicate document IDs', () => {
  // Tab IDs are local to their component while aria-controls is a document IDREF.
  // https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
  const tags = startTags(read('docs/fixture-tabs/index.html'));
  const tabs = tags.filter(({ attrs }) => attrs.role === 'tab').map(({ attrs }) => attrs);
  const panels = tags.filter(({ attrs }) => attrs.role === 'tabpanel').map(({ attrs }) => attrs);
  assert.equal(tabs.length, 4);
  assert.equal(new Set(tabs.map((tab) => tab.id)).size, 4);
  assert.equal(new Set(panels.map((panel) => panel.id)).size, 4);
  for (const [index, tab] of tabs.entries()) {
    assert.equal(tab['aria-controls'], panels[index].id);
    assert.equal(panels[index]['aria-labelledby'], tab.id);
  }
});

test('Unicode tags and tags that resemble Object properties have real archive pages', () => {
  // A tag is a label. A label equal to a property on Object.prototype must
  // remain a slug, and the CJK letters survive as a UTF-8 URL path segment.
  const html = read('blog/fixture-metadata/index.html');
  for (const [label, slug] of [
    ['constructor', 'constructor'],
    ['中文', '中文'],
  ]) {
    assert.ok(html.includes(`href="/blog/tags/${encodeURIComponent(slug)}"`));
    const archive = read(`blog/tags/${slug}/index.html`);
    assert.ok(archive.includes(label));
    assert.ok(archive.includes('href="/blog/fixture-metadata"'));
  }
});

for (const [lang, prefix] of [
  ['en', ''],
  ['pt-br', 'pt-br/'],
]) {
  test(`${lang} README and manual source examples compile against the real theme`, () => {
    const scripts = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts;
    validateCommandExamples(documentationExamples(process.cwd(), lang), scripts);

    // The author, blog and manual records are independent inputs copied from
    // the guides. The built pages resolve those records through collections.
    const post = read(`${prefix}blog/audit-authoring-example/index.html`);
    assert.match(post, /Example Author/);
    assert.match(post, /<article\b/);
    assert.match(read(`${prefix}docs/audit-authoring-example/index.html`), /<h1\b/);

    const components = read(`${prefix}docs/audit-mdx-examples/index.html`);
    const tags = startTags(components);
    assert.ok(tags.some(({ name }) => name === 'details'));
    assert.ok(tags.some(({ attrs }) => attrs.role === 'tabpanel'));
    assert.ok(tags.some(({ attrs }) => attrs.href === `/${prefix}docs/installation`));
    assert.ok(examplePages.get(lang) >= 8);
    const fonts = [];
    for (let index = 0; index < examplePages.get(lang); index += 1) {
      const page = read(`audit-examples-${lang}-${index}/index.html`);
      assert.ok(page.trim());
      for (const { attrs } of startTags(page)) {
        if (attrs.rel === 'preload' && attrs.as === 'font') fonts.push(attrs.href);
      }
    }
    // The Fontsource example imports regular Fraunces and regular Geist;
    // Astro emits both as local hashed WOFF2 assets.
    assert.equal(fonts.length, 2);
    assert.match(fonts[0], /^\/_astro\/fraunces-latin-opsz-normal\..+\.woff2$/);
    assert.match(fonts[1], /^\/_astro\/geist-latin-wght-normal\..+\.woff2$/);
    for (const href of fonts) assert.ok(existsSync(join(dist, href)), href);
  });
}

test('structured metadata preserves literal text within a single data block', () => {
  // HTML script data recognizes end tags even in JSON strings:
  // https://html.spec.whatwg.org/multipage/scripting.html#restrictions-for-contents-of-script-elements
  const html = read('blog/fixture-metadata/index.html');
  const graphs = [
    ...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
  ].map((block) => JSON.parse(block[1]));
  assert.equal(graphs.find((graph) => graph['@type'] === 'BlogPosting')?.headline, HEADLINE);
  assert.doesNotMatch(html, /<b id="fixture-marker">/);
});

test('both feed formats preserve Unicode and meet their item format contracts', () => {
  // https://www.jsonfeed.org/version/1.1/#items requires content_html or content_text.
  // RFC 3339 §4.2: subtract the -02:00 offset, yielding 01:00 UTC on January 1.
  const json = JSON.parse(read('feed.json'));
  const item = json.items.find((entry) => entry.url.endsWith('/fixture-metadata'));
  assert.equal(item?.content_text, 'Résumé & café\u0001');
  assert.equal(item?.title, HEADLINE);
  assert.equal(item?.date_published, '1970-01-01T01:00:00.000Z');

  // https://www.rssboard.org/rss-specification#ltauthorgtSubelementOfLtitemgt uses an
  // email for <author>, so a name alone belongs in the Dublin Core creator extension.
  // https://www.w3.org/TR/xml/#charsets disallows U+0001, and the five XML entities
  // encode the punctuation without changing the literal Unicode content.
  const rss = read('rss.xml');
  const xmlItem = rss.match(
    /<item>(?:(?!<item>)[\s\S])*fixture-metadata(?:(?!<item>)[\s\S])*?<\/item>/,
  )?.[0];
  assert.ok(xmlItem, 'fixture metadata item is missing from RSS');
  assert.match(rss, /xmlns:dc="http:\/\/purl\.org\/dc\/elements\/1\.1\/"/);
  assert.match(xmlItem, /<dc:creator>[^<]+<\/dc:creator>/);
  assert.doesNotMatch(xmlItem, /<author>/);
  assert.ok(!xmlItem.includes('\u0001'));
  assert.ok(xmlItem.includes('<description>Résumé &amp; café�</description>'));
  assert.ok(xmlItem.includes('<pubDate>Thu, 01 Jan 1970 01:00:00 +0000</pubDate>'));
});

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

test('changing the configured default locale moves pages and feeds to the same language prefix', () => {
  const config = join(root, 'src/brasa.config.ts');
  const original = readFileSync(config, 'utf8');
  writeFileSync(
    config,
    original.replace("default: 'en'", "default: 'pt-br'").replace('docs: true', 'docs: false'),
  );
  // Unmarked collection entries deliberately follow the default locale. Mark
  // the English content to retain its language while moving its URL prefix.
  for (const collection of ['blog', 'docs', 'authors', 'changelog']) {
    const dir = join(root, 'src/content', collection);
    for (const file of readdirSync(dir)) {
      const path = join(dir, file);
      if (/\.mdx?$/.test(file)) {
        const source = readFileSync(path, 'utf8');
        if (!/^lang:/m.test(source))
          writeFileSync(path, source.replace(/^---\r?\n/, '---\nlang: en\n'));
      } else if (file.endsWith('.json')) {
        writeFileSync(
          path,
          JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), lang: 'en' }),
        );
      }
    }
  }
  const portugueseBlog = join(root, 'src/content/blog/pt-br');
  for (const file of readdirSync(portugueseBlog)) {
    if (/\.mdx?$/.test(file)) rmSync(join(portugueseBlog, file));
  }
  buildIn(root, cleanEnv({ SITE_URL: 'https://example.com', PAGES_BASE_PATH: '/manual' }));
  // Astro omits the prefix for the configured default and keeps it on others.
  // https://docs.astro.build/en/guides/internationalization/#prefixdefaultlocale-false
  const home = read('index.html');
  assert.match(home, /<html[^>]+lang="pt-BR"/);
  assert.match(home, /hreflang="en" href="https:\/\/example\.com\/manual\/en\/"/);
  assert.match(home, /href="\/manual\/rss\.xml"/);
  assert.match(read('en/index.html'), /<html[^>]+lang="en"/);
  assert.match(read('en/index.html'), /href="\/manual\/en\/rss\.xml"/);
  const defaultFeed = JSON.parse(read('feed.json'));
  assert.equal(defaultFeed.language, 'pt-BR');
  assert.deepEqual(defaultFeed.items, []);
  // RSS 2.0 lastBuildDate is optional. An empty channel has no content date.
  // https://www.rssboard.org/rss-specification#optionalChannelElements
  assert.doesNotMatch(read('rss.xml'), /<lastBuildDate>|<item>/);
  assert.equal(JSON.parse(read('en/feed.json')).language, 'en');
  assert.ok(existsSync(join(dist, 'en/blog/fixture-metadata/index.html')));

  const dialog = startTags(home).find(({ attrs }) => attrs.id === 'search-dialog');
  assert.ok(dialog, 'search stayed enabled');
  const search = JSON.parse(dialog.attrs['data-search-strings']);
  assert.deepEqual(search.suggestions, []);
  assert.equal(search.docsHref, '');
  assert.ok(!existsSync(join(dist, 'docs/index.html')));
});

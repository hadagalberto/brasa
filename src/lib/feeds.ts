/**
 * Shared feed generation. Both locales get an RSS 2.0 and a JSON Feed 1.1
 * endpoint built from the same sorted, filtered collection so the two formats
 * can never drift apart.
 */
import { brasa } from '../brasa.config';
import { FALLBACK_SITE as FALLBACK_SITE_URL } from './site-url.mjs';
import { localeLang, localizedPath, type Locale } from '../i18n';
import { authorId, formatRssDate, getAuthor, getAuthors, getPosts, postHref } from './posts';

// Astro always passes `site` (astro.config.ts resolves it); this only guards
// direct calls from tests or scripts.
const FALLBACK_SITE = new URL(FALLBACK_SITE_URL);

const COPY: Record<Locale, { title: string; description: string; language: string }> = {
  en: {
    title: `${brasa.site.name} — Notes from the forge`,
    description:
      'Essays on deploy previews, performance, accessibility and design systems, from the team building the Brasa theme.',
    language: 'en-us',
  },
  'pt-br': {
    title: `${brasa.site.name} — Notas da forja`,
    description:
      'Ensaios sobre prévias de deploy, performance, acessibilidade e design systems, da equipe que cria o tema Brasa.',
    language: 'pt-br',
  },
};

/** Escape the five XML-significant characters outside CDATA. */
function escapeXml(text: string): string {
  // XML 1.0 §2.2 excludes most ASCII controls, lone surrogates, FFFE and FFFF.
  // eslint-disable-next-line no-control-regex
  const invalid = /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;
  return text
    .replace(invalid, '\ufffd')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function prefix(locale: Locale): string {
  return localizedPath('/', locale);
}

export async function rssXml(locale: Locale, site: URL | undefined): Promise<string> {
  const base = site ?? FALLBACK_SITE;
  const posts = await getPosts(locale);
  const copy = COPY[locale];
  const blogUrl = new URL(`${prefix(locale)}blog`, base).toString();
  const selfUrl = new URL(`${prefix(locale)}rss.xml`, base).toString();

  const items: string[] = [];
  for (const post of posts) {
    const author = await getAuthor(post.data.author, locale);
    const url = new URL(postHref(post), base).toString();
    items.push(
      [
        '    <item>',
        `      <title>${escapeXml(post.data.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <pubDate>${formatRssDate(post.data.pubDate)}</pubDate>`,
        `      <description>${escapeXml(post.data.description)}</description>`,
        `      <dc:creator>${escapeXml(author.data.name)}</dc:creator>`,
        ...post.data.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`),
        '    </item>',
      ].join('\n'),
    );
  }

  // Derive lastBuildDate from content, never `new Date()`: builds stay reproducible.
  const lastUpdate = posts.reduce(
    (latest, post) =>
      Math.max(latest, +post.data.pubDate, +(post.data.updatedDate ?? post.data.pubDate)),
    -Infinity,
  );
  const lastBuildDate = Number.isFinite(lastUpdate)
    ? `\n    <lastBuildDate>${formatRssDate(new Date(lastUpdate))}</lastBuildDate>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(copy.title)}</title>
    <link>${escapeXml(blogUrl)}</link>
    <description>${escapeXml(copy.description)}</description>
    <language>${copy.language}</language>${lastBuildDate}
    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml"/>
${items.join('\n')}
  </channel>
</rss>
`;
}

export async function jsonFeed(locale: Locale, site: URL | undefined): Promise<object> {
  const base = site ?? FALLBACK_SITE;
  const posts = await getPosts(locale);
  const copy = COPY[locale];
  const authors = await getAuthors(locale);

  return {
    version: 'https://jsonfeed.org/version/1.1',
    title: copy.title,
    home_page_url: new URL(prefix(locale), base).toString(),
    feed_url: new URL(`${prefix(locale)}feed.json`, base).toString(),
    language: localeLang[locale],
    description: copy.description,
    authors: [{ name: brasa.site.author, url: brasa.site.github }],
    items: posts.map((post) => {
      const author = authors.find((entry) => authorId(entry) === post.data.author);
      const url = new URL(postHref(post), base).toString();
      return {
        id: url,
        url,
        title: post.data.title,
        content_text: post.data.description,
        summary: post.data.description,
        date_published: post.data.pubDate.toISOString(),
        ...(post.data.updatedDate ? { date_modified: post.data.updatedDate.toISOString() } : {}),
        tags: post.data.tags,
        ...(author
          ? {
              authors: [
                {
                  name: author.data.name,
                  ...(author.data.links[0] ? { url: author.data.links[0].href } : {}),
                },
              ],
            }
          : {}),
        language: localeLang[locale],
      };
    }),
  };
}

/** One RSS 2.0 endpoint for each configured locale with a blog. */
import type { APIRoute } from 'astro';
import { brasa } from '../../brasa.config';
import { localeParams, normalizeLocale } from '../../i18n';
import { rssXml } from '../../lib/feeds';

export function getStaticPaths() {
  return brasa.features.blog ? localeParams() : [];
}

export const GET: APIRoute = async ({ params, site }) => {
  return new Response(await rssXml(normalizeLocale(params.lang), site), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

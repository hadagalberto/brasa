/** One JSON Feed 1.1 endpoint for each configured locale with a blog. */
import type { APIRoute } from 'astro';
import { brasa } from '../../brasa.config';
import { localeParams, normalizeLocale } from '../../i18n';
import { jsonFeed } from '../../lib/feeds';

export function getStaticPaths() {
  return brasa.features.blog ? localeParams() : [];
}

export const GET: APIRoute = async ({ params, site }) => {
  return new Response(JSON.stringify(await jsonFeed(normalizeLocale(params.lang), site), null, 2), {
    headers: {
      'Content-Type': 'application/feed+json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

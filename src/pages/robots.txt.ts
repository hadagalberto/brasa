/**
 * robots.txt with an absolute, base-aware Sitemap line (P2-10). Generated
 * instead of a static public/ file because the origin (SITE_URL) and the
 * base path (PAGES_BASE_PATH) are only known at build time.
 */
import type { APIRoute } from 'astro';

import { withBase } from '../lib/with-base';

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('robots.txt needs `site` (set SITE_URL)');
  const sitemap = new URL(withBase('sitemap-index.xml'), site);
  const body = ['User-agent: *', 'Allow: /', '', `Sitemap: ${sitemap.href}`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};

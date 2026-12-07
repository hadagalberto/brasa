/**
 * Resolve the site origin used for canonical, hreflang, feed, sitemap and
 * Open Graph URLs (P1-3).
 *
 * Order:
 *   1. `SITE_URL` — always wins (set it in CI or your host's dashboard).
 *   2. The deploy provider's own production URL, so Vercel, Netlify and
 *      Cloudflare Pages work with zero configuration:
 *      - Vercel: `VERCEL_PROJECT_PRODUCTION_URL` (a bare host, no scheme)
 *      - Netlify: `URL` (only when `NETLIFY=true`; `URL` is a generic name)
 *      - Cloudflare Pages: `CF_PAGES_URL` (only when `CF_PAGES=1`)
 *   3. `https://example.com` (reserved by RFC 2606, so it is nobody's real
 *      site) with a loud warning. The fallback never carries
 *      a path, so it can never disagree with the deploy base path, and it can
 *      never point search engines at somebody else's domain.
 *
 * Plain ESM so astro.config.ts and the Node unit tests share one copy.
 */

export const FALLBACK_SITE = 'https://example.com';

/** Normalise a base path to '/' or '/segment' (no trailing slash). */
export function normalizeBasePath(value) {
  const trimmed = String(value ?? '').replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '/';
}

function withScheme(value) {
  return /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {{ site: string, source: string, warnings: string[] }}
 */
export function resolveSite(env) {
  const warnings = [];
  const base = normalizeBasePath(env.PAGES_BASE_PATH);
  let site;
  let source;

  if (env.SITE_URL) {
    site = env.SITE_URL;
    source = 'SITE_URL';
  } else if (env.VERCEL_PROJECT_PRODUCTION_URL) {
    site = withScheme(env.VERCEL_PROJECT_PRODUCTION_URL);
    source = 'VERCEL_PROJECT_PRODUCTION_URL';
  } else if (env.NETLIFY === 'true' && env.URL) {
    site = withScheme(env.URL);
    source = 'URL (Netlify)';
  } else if (env.CF_PAGES === '1' && env.CF_PAGES_URL) {
    site = withScheme(env.CF_PAGES_URL);
    source = 'CF_PAGES_URL';
  } else {
    site = FALLBACK_SITE;
    source = 'fallback';
    warnings.push(
      `SITE_URL is not set, so canonical, hreflang, RSS, JSON Feed, sitemap and Open Graph ` +
        `URLs will point at ${FALLBACK_SITE}. Set SITE_URL to your public origin ` +
        `(for example SITE_URL=https://www.your-domain.com) before deploying.`,
    );
  }

  let url;
  try {
    url = new URL(site);
  } catch {
    throw new Error(`SITE_URL must be an absolute URL (from ${source}).`);
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error(`SITE_URL must be an HTTP or HTTPS URL without credentials (from ${source}).`);
  }

  // A site path is only meaningful when it matches the base path; anything
  // else silently drops or doubles path segments in absolute URLs.
  const sitePath = url.pathname.replace(/\/+$/, '') || '/';
  if (sitePath !== '/' && sitePath !== base) {
    warnings.push(
      `SITE_URL path "${sitePath}" does not match the base path "${base}". ` +
        `Use only the origin in SITE_URL and set PAGES_BASE_PATH for the subpath.`,
    );
  }

  // Only the origin is kept: every internal URL is joined as
  // `origin + withBase(path)`, so the base is applied exactly once.
  return { site: url.origin, source, warnings };
}

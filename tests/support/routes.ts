/**
 * Route discovery for the theme suite: the routes come from the BUILD, not
 * from a hand-maintained list of demo pages, so the suite keeps working when
 * an adopter renames, adds or deletes content.
 *
 * One representative page per route shape is enough for layout and axe
 * checks: `/blog/a` and `/blog/b` render through the same template.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = process.env.DIST_DIR || 'dist';

function htmlPages(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'pagefind' && entry.name !== '_astro') out.push(...htmlPages(full));
    } else if (entry.name === 'index.html') {
      const rel = relative(DIST, dir).split(sep).join('/');
      out.push(rel ? `/${rel}` : '/');
    }
  }
  return out;
}

/** Every built page route (without the deploy base), sorted. */
export function allRoutes(): string[] {
  if (!existsSync(DIST)) throw new Error(`${DIST} does not exist — run the build first`);
  return htmlPages(DIST)
    .filter((route) => !/(^|\/)404$/.test(route))
    .sort();
}

/**
 * One route per shape. Top-level pages are each their own shape; below that
 * the last segment is a slug. `/docs/a` and `/docs/b` share the shape
 * `docs/*`; `/blog/tags/x` (`blog/tags/*`) and `/blog/x` (`blog/*`) do not.
 */
export function representativeRoutes(locales: string[]): string[] {
  const seen = new Set<string>();
  const picked: string[] = [];
  for (const route of allRoutes()) {
    const parts = route.split('/').filter(Boolean);
    const locale = locales.includes(parts[0] ?? '') ? parts.shift() : '';
    const shape =
      parts.length <= 1
        ? `${locale}|${parts.join('/')}`
        : `${locale}|${parts.slice(0, -1).join('/')}/*`;
    if (seen.has(shape)) continue;
    seen.add(shape);
    picked.push(route);
  }
  return picked;
}

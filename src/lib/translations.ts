/**
 * Pages whose content may exist in one locale only (posts, docs pages, tag,
 * author and archive pages) declare the locales they are missing in, so the
 * locale switcher never links to a 404 and SEO emits hreflang only for real
 * translations. See `App.Locals.missingTranslations` in src/env.d.ts.
 */
import { locales, localizedPath, type Locale } from '../i18n';

/**
 * @param exists   whether this page has a version in `code`
 * @param fallback unlocalized path to send readers to instead (e.g. `/blog`)
 */
export async function missingTranslations(
  exists: (code: Locale) => boolean | Promise<boolean>,
  fallback: string,
): Promise<Partial<Record<Locale, string>>> {
  const missing: Partial<Record<Locale, string>> = {};
  for (const code of locales) {
    if (!(await exists(code))) missing[code] = localizedPath(fallback, code);
  }
  return missing;
}

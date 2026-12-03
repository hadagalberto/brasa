// @ts-check
/**
 * The `lang` field of every content collection, derived from the configured
 * locales (P2-10). Adding `{ code: 'es', ... }` to `brasa.locales.available`
 * makes `lang: es` valid in front matter without touching content.config.ts.
 */
import { z } from 'astro/zod';

/**
 * @template {string} T
 * @param {readonly T[]} codes  locale codes, e.g. `['en', 'pt-br']`
 * @param {T} fallback          value used when an entry omits `lang`
 */
export function localeSchema(codes, fallback) {
  if (codes.length === 0) throw new Error('brasa.locales.available is empty');
  if (!codes.includes(fallback)) {
    throw new Error(`default locale "${fallback}" is not in [${codes.join(', ')}]`);
  }
  return z.enum(/** @type {[T, ...T[]]} */ ([...codes])).default(fallback);
}

/**
 * Collection ids carry the locale folder (`pt-br/my-post`); route slugs do
 * not. Strips the leading folder when it is one of the configured locales.
 * @param {string} id
 * @param {readonly string[]} codes
 */
export function stripLocaleFolder(id, codes) {
  const slash = id.indexOf('/');
  if (slash > 0 && codes.includes(id.slice(0, slash))) return id.slice(slash + 1);
  return id;
}

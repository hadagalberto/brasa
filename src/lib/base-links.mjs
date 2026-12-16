/**
 * Markdown/MDX link base-path plugin (P1-1).
 *
 * Authors write site links the natural way — `[Install](/docs/installation)` —
 * and expect them to work wherever the site is deployed. Under a deploy base
 * path such as `/brasa`, a bare `/docs/installation` escapes the site and 404s.
 * This hast plugin for Astro's default Markdown processor (Sätteri) prefixes
 * the base onto root-relative link and image destinations in `.md` and
 * `.mdx`, including literal JSX attributes such as `<img src="/…">`.
 *
 * Left alone: protocol-relative (`//cdn…`), absolute (`https:`), fragment
 * (`#x`), query-only, relative (`../x`) and already-prefixed hrefs.
 *
 * Plain ESM (no TypeScript) so `astro.config.ts` and the Node unit tests can
 * both import it directly.
 */

/** Normalise a base to '' (root) or '/segment'. */
function normalizeBase(base) {
  const trimmed = String(base ?? '/').replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

/**
 * Prefix `base` onto a root-relative href. Exported for tests.
 * @param {string} href
 * @param {string} base
 * @returns {string}
 */
export function prefixBase(href, base) {
  const prefix = normalizeBase(base);
  if (!prefix || typeof href !== 'string') return href;
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const pathname = href.split(/[?#]/, 1)[0];
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
    return href;
  }
  return `${prefix}${href}`;
}

/**
 * Sätteri hast plugin that rewrites root-relative links and images.
 * @param {string} base The Astro `base` (e.g. '/', '/brasa').
 */
export function baseLinksPlugin(base) {
  const types = ['a', 'img'];
  const rewriteJsx = (node, ctx) => {
    const property = node.name === 'a' ? 'href' : 'src';
    for (const attribute of node.attributes ?? []) {
      if (attribute.type !== 'mdxJsxAttribute' || attribute.name !== property) continue;
      if (typeof attribute.value !== 'string') continue; // `{expression}` values
      const next = prefixBase(attribute.value, base);
      if (next !== attribute.value) ctx.setAttribute(node, property, next);
    }
  };
  return {
    name: 'brasa-base-links',
    element: {
      filter: types,
      visit(node, ctx) {
        const property = node.tagName === 'a' ? 'href' : 'src';
        const value = node.properties?.[property];
        const next = prefixBase(value, base);
        if (typeof value === 'string' && next !== value) ctx.setProperty(node, property, next);
      },
    },
    mdxJsxTextElement: { filter: types, visit: rewriteJsx },
    mdxJsxFlowElement: { filter: types, visit: rewriteJsx },
  };
}

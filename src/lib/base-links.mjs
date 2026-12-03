/**
 * Markdown/MDX link base-path plugin (P1-1).
 *
 * Authors write site links the natural way — `[Install](/docs/installation)` —
 * and expect them to work wherever the site is deployed. Under a deploy base
 * path such as `/brasa`, a bare `/docs/installation` escapes the site and 404s.
 * This hast plugin for Astro's default Markdown processor (Sätteri) prefixes
 * the base onto every link whose href starts with a single `/`, in `.md` and
 * `.mdx` alike, including plain `<a href="/…">` written as JSX in MDX.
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
  if (href === prefix || href.startsWith(`${prefix}/`) || href.startsWith(`${prefix}#`)) {
    return href;
  }
  return `${prefix}${href}`;
}

/**
 * Sätteri hast plugin that rewrites root-relative `<a href>` values.
 * @param {string} base The Astro `base` (e.g. '/', '/brasa').
 */
export function baseLinksPlugin(base) {
  const rewriteJsx = (node, ctx) => {
    if (node.name !== 'a') return;
    for (const attribute of node.attributes ?? []) {
      if (attribute.type !== 'mdxJsxAttribute' || attribute.name !== 'href') continue;
      if (typeof attribute.value !== 'string') continue; // `{expression}` values
      const next = prefixBase(attribute.value, base);
      if (next !== attribute.value) ctx.setAttribute(node, 'href', next);
    }
  };
  return {
    name: 'brasa-base-links',
    element: {
      filter: ['a'],
      visit(node, ctx) {
        const href = node.properties?.href;
        const next = prefixBase(href, base);
        if (typeof href === 'string' && next !== href) ctx.setProperty(node, 'href', next);
      },
    },
    mdxJsxTextElement: { filter: ['a'], visit: rewriteJsx },
    mdxJsxFlowElement: { filter: ['a'], visit: rewriteJsx },
  };
}

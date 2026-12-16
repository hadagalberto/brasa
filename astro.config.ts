// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import expressiveCode from 'astro-expressive-code';
import tailwindcss from '@tailwindcss/vite';
import { satteri } from '@astrojs/markdown-satteri';

import { brasa } from './src/brasa.config';
import { brasaEcThemes } from './src/lib/ec-themes';
import { baseLinksPlugin } from './src/lib/base-links.mjs';
import { resolveSite } from './src/lib/site-url.mjs';

const BASE_PATH = brasa.basePath;
const { site: SITE_URL, warnings } = resolveSite(process.env);

// `astro dev` serves on localhost anyway; everywhere else a wrong origin ends
// up in canonical/hreflang/feed/OG URLs, so say it loudly.
if (!process.argv.slice(2).includes('dev')) {
  for (const warning of warnings) {
    console.warn(`
[33m[brasa] WARNING: ${warning}[39m
`);
  }
}

const ecThemes = brasaEcThemes(brasa.colors.accentHue);

export default defineConfig({
  site: SITE_URL,
  base: BASE_PATH,
  // Build tests share installed packages through a junction. Keep Astro's
  // content store scoped to each checkout so fixture entries cannot leak.
  cacheDir: './.astro/cache',
  i18n: {
    defaultLocale: brasa.locales.default,
    locales: brasa.locales.available.map((entry) => entry.code),
    routing: { prefixDefaultLocale: false, redirectToDefaultLocale: false },
  },
  integrations: [
    expressiveCode({
      // Named "dark"/"light" so the default themeCssSelector
      // (`[data-theme='<name>']`) matches the theme attribute on <html>.
      themes: [ecThemes.dark, ecThemes.light],
      // Theme switching is manual (data-theme attribute), not OS-based.
      useDarkModeMediaQuery: false,
      styleOverrides: {
        borderRadius: '0.75rem',
        codeFontSize: '0.875rem',
        codeLineHeight: '1.7',
        codePaddingBlock: '1rem',
        codePaddingInline: '1.25rem',
      },
    }),
    mdx(),
    // sitemap-index.xml + sitemap-0.xml with hreflang alternates (P2-10).
    // The 404 page is not content; robots.txt (src/pages) points here.
    sitemap({
      i18n: {
        defaultLocale: brasa.locales.default,
        locales: Object.fromEntries(
          brasa.locales.available.map((entry) => [entry.code, entry.lang]),
        ),
      },
      filter: (page) => !/\/404\/?$/.test(new URL(page).pathname),
    }),
  ],
  markdown: {
    // Root-relative links in .md/.mdx content get the deploy base path, so
    // `[Install](/docs/installation)` works under `/brasa` too.
    processor: satteri({
      hastPlugins: [
        baseLinksPlugin(BASE_PATH),
        {
          name: 'brasa-focusable-pre',
          element: {
            filter: ['pre'],
            visit(node, ctx) {
              if (node.properties?.tabIndex === undefined) ctx.setProperty(node, 'tabIndex', 0);
            },
          },
        },
      ],
    }),
    // Expressive Code handles all code highlighting.
    syntaxHighlight: false,
  },
  vite: {
    plugins: [tailwindcss()],
  },
});

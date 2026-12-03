<p align="center">
  <a href="https://github.com/hadagalberto/brasa">
    <img src=".github/assets/home-1440-dark.webp" alt="Brasa home page in the dark theme" width="1440" />
  </a>
</p>

<h1 align="center">Brasa</h1>

<p align="center"><strong>A premium, dark-first, ember-accented theme for Astro.</strong></p>

<p align="center">
  <a href="LICENSE">MIT license</a> · <a href="https://astro.build">Built with Astro</a> ·
  <a href="README.pt-BR.md">Português (Brasil)</a>
</p>

Brasa is an open-source theme for SaaS and product sites: a landing page, blog,
documentation manual, pricing, changelog and the static tooling that makes them
fast. It is warm where most themes are cold — a near-black canvas with a hint of
brown, an ember gradient from deep red-orange to amber, editorial serif display
type, and obsessive attention to speed and accessibility.

Everything is real. No lorem ipsum, no placeholder sections, no TODOs and no
broken links. The demo product is **Brasa Cloud — deploy previews for teams**,
written in English and Portuguese.

---

## What's inside

| Surface                           | What you get                                                                                                                                                                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**                          | Pointer-reactive ember glow, an HTML/CSS deploy-dashboard mock, SVG wordmark cloud, a six-card spotlight bento, scroll-drawn steps, Expressive Code tabs, count-up metrics, an accessible testimonial marquee, pricing teaser and animated FAQ. |
| **Pricing**                       | Three tiers plus enterprise, a monthly/yearly toggle with no layout shift, a responsive comparison table and FAQ.                                                                                                                               |
| **Blog**                          | Featured post, grid, tags, authors, pagination, reading time, sticky table of contents, related posts, share links, RSS + JSON feeds in both locales and generated OG cards.                                                                    |
| **Docs**                          | Eleven real pages per locale documenting the theme itself, ordered/collapsible sidebar, mobile drawer, breadcrumbs, TOC, edit links and live component examples.                                                                                |
| **Changelog**                     | Timeline from a content collection with version badges and anchors.                                                                                                                                                                             |
| **About · Contact · 404 · Legal** | Full supporting pages, both locales, accessible forms and on-brand error state.                                                                                                                                                                 |
| **Search**                        | Pagefind static index with a custom command palette (`Ctrl/⌘+K` or `/`), keyboard navigation, and heading-anchored sub-results.                                                                                                                 |

### Design and engineering details

- **Dark-first OKLCH system** — semantic tokens on `:root` and `[data-theme='light']`, layered surfaces, hairlines via `color-mix()`, no pure black or white, AA/AAA contrast.
- **One hue to re-theme everything** — change `colors.accentHue` in `brasa.config.ts`; CSS tokens, syntax themes and OG images all recompute.
- **Editorial typography** — self-hosted variable Fraunces (display), Geist (text) and Geist Mono, subset to latin/latin-ext with `font-display: swap`; only Fraunces regular and Geist are preloaded.
- **Purposeful motion** — 150–400 ms eases, scroll-driven reveals with a visible `@supports` fallback, View Transitions with a shared-element blog-card morph, reduced-motion respected everywhere.
- **Zero UI frameworks** — interactive islands are small vanilla TypeScript modules with delegated listeners; total JS per page stays under 20 KB gzipped (asserted in tests).
- **Accessible by default** — skip link, focus-visible ember rings, focus traps in dialogs, native `<details>` accordions, labelled forms, and zero axe violations on every route in both themes.

### Visual tour

| Dark                                                                                      | Light                                                                                       |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| <img src=".github/assets/home-1440-dark.webp" alt="Home — dark" width="640" />            | <img src=".github/assets/home-1440-light.webp" alt="Home — light" width="640" />            |
| <img src=".github/assets/pricing-1440-dark.webp" alt="Pricing — dark" width="640" />      | <img src=".github/assets/pricing-1440-light.webp" alt="Pricing — light" width="640" />      |
| <img src=".github/assets/docs-components-1440-dark.webp" alt="Docs — dark" width="640" /> | <img src=".github/assets/docs-components-1440-light.webp" alt="Docs — light" width="640" /> |

These six images come from `npm run screenshots` (WebP, under 300 KB each, in
`.github/assets/`). The test suite never writes them: visual regressions are
caught by `tests/demo/visual.spec.ts`, which compares against Linux baselines.

---

## Quick start

Brasa is not published to npm. Start from the GitHub repository, either as a
template or as a clone:

```sh
# A new site from the template (copies the repository at main)
npm create astro@latest -- --template hadagalberto/brasa my-site
#   or, equivalently: npx degit hadagalberto/brasa my-site

cd my-site
npm install
npm run reset      # optional: strip the demo down to one post, doc, author and release
npm run dev        # http://localhost:4321
```

To work on the theme itself:

```sh
git clone https://github.com/hadagalberto/brasa.git
cd brasa
npm install
npm run dev
```

Requires **Node.js 22.23.4 or newer** (the minimum Astro 7 supports; `.nvmrc` pins 22, and CI
also tests Node 24).

**What a scaffold copies.** Templates have no ignore list, so a new project
receives the whole repository. `npm run reset` removes what describes Brasa
rather than your site: the demo content (except one example of each kind), the
demo test suite `tests/demo/` and its visual baselines, `SPEC.md`,
`CHANGELOG.md` and `docs/`, and it replaces the maintainer's author profile
with a placeholder (`your-name`). The Pages deploy workflow stays but does not
run until you enable it ([GitHub Pages](#github-pages)). Delete `.github/assets/` and
`.github/workflows/visual-baselines.yml` too if you do not want the README
images and the baseline workflow. The theme suite (`npm run test:theme`) keeps
passing after any of these edits; CI proves it on every push.

## Scripts

| Command                                   | What it does                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run dev`                             | Start the dev server                                                                      |
| `npm run build`                           | Verify MDX frontmatter, build to `dist/`, generate the Pagefind index (when search is on) |
| `npm run preview`                         | Serve the built site locally                                                              |
| `npm run check`                           | `astro check` — TypeScript and template diagnostics                                       |
| `npm run lint`                            | ESLint (TypeScript, Astro templates, config files)                                        |
| `npm run format` / `npm run format:check` | Prettier (Astro + Tailwind class sorting, LF line endings)                                |
| `npm test`                                | Playwright e2e + axe (`tests/theme` and `tests/demo`), then visual regression             |
| `npm run test:theme`                      | Content-agnostic theme suite plus the built-site checks; passes for any content           |
| `npm run test:unit`                       | `node:test` unit suites (crawler, helpers, workflows, reset script)                       |
| `npm run test:links`                      | Built-site checks: internal links, OG images, sitemap, robots.txt, HTML content model     |
| `npm run test:build`                      | Real builds in child processes: `SITE_URL` fallbacks, `.md` posts, cover images           |
| `npm run screenshots`                     | Regenerate the six README images in `.github/assets/` (not part of `npm test`)            |
| `npm run reset`                           | Strip the demo content and theme-only files (`-- --dry` lists them first)                 |
| `npm run lhci`                            | Lighthouse CI, mobile and desktop presets (≥ 0.98 in all four categories)                 |
| `npm run verify:mdx`                      | Validate every MDX frontmatter block, import boundary and code fence                      |
| `npm run check:engines`                   | Check `engines.node` against the strictest installed dependency                           |
| `npm run og`                              | Regenerate the default Open Graph image (`public/og.png`)                                 |

Always build before testing: Playwright, Lighthouse and the built-site checks serve `dist/`.

## Configuration

Everything lives in [`src/brasa.config.ts`](src/brasa.config.ts):

```ts
export const brasa: BrasaConfig = {
  site: { name: 'Brasa', github: 'https://github.com/hadagalberto/brasa' /* … */ },
  logo: { text: 'brasa' },
  nav: [/* … */],
  footer: { columns: [/* … */], socials: [/* … */], newsletter: { action: '' }, note: '…' },
  locales: { default: 'en', available: [/* en, pt-br */] },
  colors: { accentHue: 35 },
  fonts: { display: 'Fraunces Variable', sans: 'Geist Variable', mono: 'Geist Mono Variable' },
  features: { blog: true, docs: true, changelog: true, search: true },
  basePath: '/',
  contact: { action: '' },
};
```

- **Accent hue** — `colors.accentHue` drives the OKLCH ember scale, code-block themes and OG cards. `/styleguide` has a live slider to preview a value before committing.
- **Feature toggles** — `features` controls which sections appear in navigation, footer, feeds and the search dialog.
- **Base path** — `basePath` (or `PAGES_BASE_PATH`) sets the deploy base; Playwright and Lighthouse read the same value.
- **Forms** — `footer.newsletter.action` and `contact.action` (or `CONTACT_FORM_ACTION`) point at a static endpoint. Empty values keep the accessible local demo/success state.
- **Content** — `src/content/` holds blog, docs, authors and changelog collections with Zod schemas; add a `.md` or `.mdx` file and the index, feeds, sitemap, sidebar, pagination and OG image update automatically. A post may set `cover` (a local image, optimized to responsive WebP) with a required `coverAlt`; the cover then doubles as its social card. The `lang` field accepts exactly the codes in `locales.available`.

See [Configuration](https://hadagalberto.github.io/brasa/docs/configuration/) and
[Design tokens](https://hadagalberto.github.io/brasa/docs/design-tokens/) for the full guide.

## Deployment

The output is static (`dist/`). Every target below runs `npm ci && npm run build`
and publishes `dist`. Two variables matter:

- `SITE_URL` — the public origin, used for canonical, hreflang, sitemap, RSS,
  JSON Feed and Open Graph URLs. When it is unset, the build uses the host's own
  variable (`VERCEL_PROJECT_PRODUCTION_URL` on Vercel, `URL` on Netlify,
  `CF_PAGES_URL` on Cloudflare Pages) and otherwise falls back to
  `https://example.com` with a loud warning.
- `PAGES_BASE_PATH` — only for a subpath deployment (`/repo`). Root-relative
  links in Markdown and MDX get the base path automatically.

### GitHub Pages

The bundled [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) is
**off by default** in your copy: it deploys only the theme's own demo, so a new
project never publishes to Pages by surprise. To turn it on:

1. Enable **Settings → Pages → Source: GitHub Actions**.
2. Add the repository variable `DEPLOY_PAGES` with the value `true`
   (**Settings → Secrets and variables → Actions → Variables**). Every push to
   `main` then deploys. Without the variable you can still run the workflow by
   hand from the **Actions** tab.

It reads the base path and site URL from `actions/configure-pages`, so project
pages (`/<repo>`), user pages and custom domains need no edits to the workflow,
in forks and renamed repositories too.

### Vercel

Import the repository. Framework preset: **Astro**. Build command
`npm run build`, output directory `dist`. Set `SITE_URL` to your custom domain;
without it the production `*.vercel.app` URL is used.

### Netlify

New site → import from Git. Build command `npm run build`, publish directory
`dist`. Set `SITE_URL` for a custom domain; otherwise Netlify's `URL` is used.

### Cloudflare Pages

Connect the repository. Build command `npm run build`, build output `dist`.
Set `NODE_VERSION=22` and `SITE_URL` (otherwise the `*.pages.dev` URL is used).

## Quality gates

`npm run build`, `npm run check`, `npm run lint`, `npm run format:check`,
`npm test` and `npm run lhci` all pass locally. CI runs the checks on Linux,
macOS and Windows with Node 22, and on Linux with Node 24. It also builds under
`/brasa`, with every optional feature off, and after the two first-hour edits a
new user makes (rename the site and trim the content; `npm run reset`) and with
five footer columns. The
built-site checks crawl every internal link, sitemap entry and OG image; the
browser suites audit every page shape with axe in both themes and check the JS
budget, theme persistence, keyboard navigation, reduced motion, i18n routing and
layout invariants at 375 and 1440 px. Visual regression compares five pages
against committed Linux baselines. The Lighthouse reports of every CI run are
uploaded as the `lighthouse-reports` artifact, so the ≥ 0.98 claim can be checked.

## Project structure

```
src/
  components/     Astro component library (zero UI frameworks)
  content/        blog, docs, authors and changelog collections (MDX + JSON)
  i18n/           English and pt-BR dictionaries
  layouts/        BaseLayout, DocsLayout
  lib/            posts, docs, feeds, OG, colour and Expressive Code helpers
  pages/          routes, feeds, OG image endpoints
  scripts/        vanilla TS islands
  styles/         global.css — OKLCH tokens, typography, motion
tests/theme/      invariants for any content (axe, layout, JS budget)
tests/demo/       assertions about the demo copy, visual regression
tests/unit/       node:test suites: dist link crawler, OG sizes, helpers
tests/variants/   minimal-config build (empty socials, features off)
.github/assets/   README images (npm run screenshots)
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). In short: keep changes small, run
`npm run format && npm run check && npm run lint && npm run build && npm test`,
and never commit generated `dist/` artifacts.

## Credits

See [CREDITS.md](CREDITS.md) for the full list. In short: Fraunces, Geist and
Geist Mono via Fontsource (SIL OFL); Astro, Tailwind CSS, MDX, Expressive Code,
Pagefind (MIT); Playwright and Lighthouse CI (Apache-2.0); axe-core (MPL-2.0).

## License

MIT — see [LICENSE](LICENSE). Font files retain their original open licenses
inside `src/styles` via Fontsource. No external image hotlinks are used.

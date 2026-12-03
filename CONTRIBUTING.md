# Contributing to Brasa

Thanks for helping make Brasa better. This document covers the local workflow,
the quality bar and the conventions that keep the theme consistent.

## Ground rules

- Stay inside the repository. Never push, publish or deploy.
- No lorem ipsum, placeholders, TODOs or half-finished pages. Demo copy must be
  realistic and available in both English and pt-BR.
- Do not add external image hotlinks or UI frameworks. Visuals are CSS/SVG;
  interactivity is vanilla TypeScript.
- Commit with [Conventional Commits](https://www.conventionalcommits.org/):
  `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.

## Getting started

```sh
git clone https://github.com/hadagalberto/brasa.git
cd brasa
npm install
npm run dev
```

Node 22.23.4 or newer is required (see `engines` in `package.json` and `.nvmrc`). The site is served at `http://localhost:4321`.

## Before you open a pull request

Run the full gate locally — CI runs the same commands on Linux, macOS and
Windows:

```sh
npm run format          # Prettier, Astro + Tailwind class sorting, LF endings
npm run check           # astro check: 0 errors, 0 warnings
npm run lint            # ESLint
npm run test:unit       # node:test unit suites
npm run build           # verify MDX, build to dist/, index Pagefind when search is on
npm run test:links      # built-site checks: links, OG images, sitemap, HTML content model
npm test                # Playwright + axe against dist/, then visual regression (Linux)
npm run test:build      # real builds: SITE_URL fallbacks, .md posts, cover images
npm run lhci            # Lighthouse CI, mobile + desktop (≥ 0.98 each)
```

Always build before testing: Playwright, Lighthouse and the built-site checks
serve `dist/`. Set `SITE_URL` for builds you test (CI uses
`https://example.com`); without it the build warns and falls back to that
origin. The Playwright config pins `127.0.0.1` so the server is reachable on
every OS. `npm test` must leave `git status` clean: CI fails otherwise.

## Where things live

| Change                                          | File(s)                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| Identity, nav, footer, accents, features, forms | `src/brasa.config.ts`                                                           |
| Design tokens, typography, motion               | `src/styles/global.css`                                                         |
| UI strings                                      | `src/i18n/en.ts` and `src/i18n/pt-br.ts` (keep key sets identical)              |
| Components                                      | `src/components/*.astro`; export MDX-usable ones from `mdx.ts`                  |
| Blog / docs / authors / changelog               | `src/content/**` (frontmatter validated by `verify-mdx.mjs`)                    |
| Page layouts                                    | `src/layouts/BaseLayout.astro`, `DocsLayout.astro`                              |
| Behaviour                                       | one of `src/scripts/*.ts`; prefer delegated listeners                           |
| Theme tests (any content)                       | `tests/theme/*.spec.ts`; routes come from the build (`tests/support/routes.ts`) |
| Demo tests (this site's copy)                   | `tests/demo/*.spec.ts`; route list in `tests/support/helpers.ts`                |
| Built-site and unit checks                      | `tests/unit/*.test.mjs` (`node:test`), real builds in `tests/build/`            |
| Visual regression baselines                     | `tests/__screenshots__/` (Linux, from the Visual baselines workflow)            |
| README images                                   | `.github/assets/` (`npm run screenshots`)                                       |

## Conventions

- **Tokens, not literals.** Colors, type sizes, radii and motion come from
  `@theme` / semantic custom properties. No `#000` or `#fff`.
- **Both themes, both locales.** A new component must look right in dark and
  light and must have strings in both dictionaries.
- **Accessibility is a gate.** Every route is audited with axe in both themes,
  keyboard navigation must work, dialogs must trap focus, and reduced motion
  must disable animation.
- **JS budget.** Total JavaScript per page stays under 20 KB gzipped; the budget
  is asserted in `tests/theme/behaviour.spec.ts` for every page shape.
- **Search hygiene.** Prose is indexed via `data-pagefind-body`; code, file
  trees and navigation chrome are marked `data-pagefind-ignore`.
- **Theme tests read the config, not the copy.** A test in `tests/theme/` must
  pass for any content (CI runs it after renaming the site and after
  `npm run reset`). Assertions about the demo wording go in `tests/demo/`.
- **Visual baselines are reviewed, never regenerated to go green.** Run the
  _Visual baselines_ workflow, download its artifact, look at every image, and
  commit `tests/__screenshots__/` only for an intended change. README images
  come from `npm run screenshots`.

## Reporting bugs

Include the route, viewport, theme, browser and a reproducible sequence. For
visual issues attach a screenshot, or the diff image from a failing visual test.

## License

By contributing you agree that your work is licensed under the project's
[MIT license](LICENSE).

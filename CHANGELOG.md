# Changelog

All notable changes to Brasa are documented here. The demo product's release
notes also live on the site at `/changelog` (English and `/pt-br/changelog`).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### 2026-12 improvement pass

See [docs/IMPROVEMENTS-2026-12.md](docs/IMPROVEMENTS-2026-12.md) for the item-by-item status and tests.

#### Fixed

- Root-relative links in Markdown/MDX, blog breadcrumbs, the home styleguide CTA and the 404 locale switcher now carry the deploy base path (P1-1).
- English docs pages pointed `og:image` at `*-en.png` files that were never generated (P1-2).
- `SITE_URL` no longer defaults to the author's domain: the build uses `SITE_URL`, then the host's own variable (Vercel, Netlify, Cloudflare Pages), then `https://example.com` with a warning. The deploy workflow reads base path and URL from `actions/configure-pages` instead of hardcoding `/brasa` (P1-3).
- `engines.node` and every doc now say Node 22.23.4 or newer, the minimum Astro 7 supports (P1-4).
- The footer no longer links to an unrelated Discord server; only GitHub and RSS ship by default. Demo author profiles now link only to the maintainer's GitHub account: the X link and the fictional authors' GitHub links pointed at accounts the project could not verify (P1-5).
- The Deployment docs render four real code blocks per locale again; `verify:mdx` rejects fences reflowed onto one line (P2-6).
- The footer grid adapts to any number of link columns (P2-7).
- Turning off blog, docs, changelog or search leaves no link, button or script behind (P2-8).
- Posts, docs, tag, author and archive pages that exist in one locale only no longer link to a 404 from the locale switcher or hreflang.
- The blog and tags indexes no longer render an empty list when there is one post or none.
- The logo link's accessible name contains its visible wordmark after a site rename (WCAG 2.5.3).
- Selection, blockquote, callout and search-highlight colours used undefined `--ember-*` variables and never painted.
- The pt-BR styleguide overflowed at 375 px; the button row now wraps.
- `.github/workflows/deploy.yml` no longer deploys every copy of the theme: a scaffold or fork inherited it and published to Pages on its first push to `main`. It now runs for the theme's own demo repository, for any repository with the Actions variable `DEPLOY_PAGES=true`, or when started by hand. READMEs and the Deployment docs say how to turn it on (follow-up review).
- `npm run reset` replaced nothing in the kept author profile, so a reset site still showed the maintainer's name, location and GitHub link. It now writes a placeholder author `your-name` per locale and points the kept post at it (follow-up review).
- The lockfile pins `minimatch` 11.0.13 instead of 11.0.9, which carried GHSA-3924-r96c-gp9w (a crafted pattern could bypass the shared matcher cache's key weighting); every dependent accepts `^11.0.x`, so nothing else moves.
- Breadcrumb separators sit inside the `<li>`; the newsletter input has a 2 px focus ring; internal 404 links use a plain arrow; only two fonts are preloaded; the no-JS tab fallback no longer puts `<style>` inside `<noscript>` in the body (P3-12).

#### Added

- `@astrojs/sitemap` with hreflang alternates and a generated `robots.txt` with an absolute, base-aware `Sitemap:` line (P2-10).
- Plain `.md` posts and docs, an optional `cover` image with required `coverAlt` (responsive WebP via `astro:assets`, also used as the social card), and a `lang` schema derived from `brasa.locales` (P2-10).
- Visual regression against Linux baselines for five pages × two widths × two themes, with a manual baseline workflow that also proves stability and sensitivity (P2-9).
- `npm run reset`, `npm run screenshots`, `npm run test:theme`, `test:unit`, `test:links`, `test:build` and `check:engines`.
- Built-site checks: link and fragment crawler over HTML, XML and JSON; OG image sizes; sitemap; HTML content model (html-validate).
- CI: Node 24, a minimal-config job, a build-tests job, three template scenarios (rename + trim, `npm run reset`, five footer columns), a clean-tree check, Lighthouse reports as an artifact, read-only permissions, timeouts and cancel-in-progress. Dependabot for npm and GitHub Actions.

#### Changed

- Tests are split into `tests/theme` (any content), `tests/demo` (this site's copy), `tests/unit` and `tests/build`.
- README images are six WebP files in `.github/assets/` (under 60 KB each).
- `satori` 0.64 and `npm audit fix`: `npm audit` reports 0 vulnerabilities.

#### Removed

- `docs/screenshots/` (165 PNGs, 115 MB) and the capture-only visual spec that rewrote them on every `npm test`.

### Added

- Full visual review at 375 / 768 / 1440 px in dark and light themes, with
  reference captures saved to `docs/screenshots/` for every page type.
- `README.pt-BR.md`, `CHANGELOG.md`, `CONTRIBUTING.md` and `CREDITS.md`.
- English and Portuguese RSS + JSON feed endpoints.
- Standalone `Organization` JSON-LD node and a configurable contact endpoint.
- Cross-platform CI matrix (Linux, macOS, Windows) with IPv4-pinned test servers.

### Fixed

- Sticky header background now activates for programmatic scrolls and restored
  scroll positions, with regression tests in both themes.
- Pagefind excerpts no longer surface raw code, file trees or JSX prop syntax;
  heading-anchored sub-results are surfaced in the search dialog.
- Full-page captures disable scroll reveals so no section is hidden.

## [2.4.0] — 2026-11-18

### Added

- Comment anchors that survive a rebuild.
- Per-branch links that copy the current viewport.
- Portuguese (Brazil) interface and content.

### Changed

- Preview cards show build provenance.
- Cache keys include the framework version.

## [2.3.2] — 2026-10-29

### Fixed

- Cold builds now reuse cached layers instead of restoring everything.
- Large monorepos no longer time out on the first run.

### Changed

- Build logs stream with tighter batching.

## [2.3.0] — 2026-10-11

### Added

- Commit-level rollback with a visible status timeline.
- Branch-level environment variables.

### Changed

- Deploy queue groups previews by branch.

## [2.2.1] — 2026-09-23

### Fixed

- Stale preview links after a force push.
- Log streaming stopped when a tab was backgrounded.

## [2.2.0] — 2026-09-02

### Added

- Shareable preview links with expiry.
- Build log search and line anchors.

### Changed

- The preview list loads incrementally.

## [2.1.0] — 2026-07-30

### Added

- Preview environments for every pull request.
- Team regions and per-region build status.

[Unreleased]: https://github.com/hadagalberto/brasa/compare/v2.4.0...HEAD
[2.4.0]: https://github.com/hadagalberto/brasa/compare/v2.3.2...v2.4.0
[2.3.2]: https://github.com/hadagalberto/brasa/compare/v2.3.0...v2.3.2
[2.3.0]: https://github.com/hadagalberto/brasa/compare/v2.2.1...v2.3.0
[2.2.1]: https://github.com/hadagalberto/brasa/compare/v2.2.0...v2.2.1
[2.2.0]: https://github.com/hadagalberto/brasa/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/hadagalberto/brasa/releases/tag/v2.1.0

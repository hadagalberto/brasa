/**
 * Visual regression (P2-9): a small set of above-the-fold screenshots compared
 * against committed baselines. Unlike the old capture script this ASSERTS: a
 * colour, spacing or font change that moves more than the pinned pixel budget
 * fails the suite.
 *
 * Baselines are Linux-only (fonts and anti-aliasing differ per OS), generated
 * in CI by the "Visual baselines" workflow and committed after review. The
 * spec runs from playwright.visual.config.ts at the root path only (the
 * base-path build paints the same pixels). README images come from
 * `npm run screenshots`, not from this file.
 */
import { expect, test } from '../support/base';

const pages = [
  ['home', '/'],
  ['pricing', '/pricing'],
  ['post', '/blog/deploy-previews-are-the-prs-missing-half'],
  ['docs', '/docs/installation'],
  ['404', '/definitely-not-a-page'],
] as const;

const viewports = [
  [375, 720],
  [1440, 900],
] as const;

// Software rasterization with fixed colour and text settings, so the same
// build paints the same pixels on every run (GPU compositing does not).
test.use({
  launchOptions: {
    args: [
      '--disable-gpu',
      '--force-color-profile=srgb',
      '--font-render-hinting=none',
      '--disable-lcd-text',
    ],
  },
});

test.describe('visual regression', () => {
  // VISUAL_ANY_OS=1 lets you experiment locally with throwaway baselines
  // (they get a -win32/-darwin suffix and are gitignored).
  test.skip(
    process.platform !== 'linux' && !process.env.VISUAL_ANY_OS,
    'baselines are generated on Linux only',
  );

  for (const [name, route] of pages) {
    for (const [width, height] of viewports) {
      for (const theme of ['dark', 'light'] as const) {
        test(`${name} ${width}px ${theme}`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          // The theme is chosen before first paint, through the same storage
          // key the no-flash bootstrap reads, so nothing repaints mid-capture.
          await page.addInitScript((next) => {
            localStorage.setItem('brasa:theme', next);
          }, theme);
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.goto(route);
          await page.evaluate(() => {
            // Pins every scroll-reveal to its final state (see global.css).
            document.documentElement.setAttribute('data-capture', '');
          });
          // The film-grain overlay is random noise at 3-5% opacity: it adds
          // nothing to compare and quadruples the PNG size.
          await page.addStyleTag({ content: 'body::after { display: none !important; }' });
          await page.evaluate(() => document.fonts.ready);
          await expect(page).toHaveScreenshot(`${name}-${width}-${theme}.png`, {
            animations: 'disabled',
            caret: 'hide',
            // Regions that change between runs by design: the marquee and
            // count-up numbers animate, and dates/years come from the clock.
            // The 11px stroke icons inside the dashboard mock are the one
            // non-deterministic paint: CI's Node 24 runner and Windows both
            // drew up to 46 different pixels there between identical runs
            // (diff box x 858-1227, y 569-707 on home 1440). They are masked;
            // everything around them is still compared at zero tolerance.
            mask: [page.locator('.marquee-track, [data-countup], time, .mock-window svg')],
            // Pinned budget: zero differing pixels at zero colour tolerance.
            // With the icons above masked, CPU rasterization on the Linux CI
            // image paints identical pixels on every runner seen so far. Some
            // tokens paint very few pixels (--color-ember-500 fills the logo's
            // 1px ember dot above the fold), so any tolerance would hide them.
            maxDiffPixelRatio: 0,
            threshold: 0,
          });
        });
      }
    }
  }
});

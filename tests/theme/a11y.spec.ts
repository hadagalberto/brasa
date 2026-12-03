/**
 * Theme invariant: every page shape passes axe (WCAG 2.1 A/AA) in both
 * themes, including the 404. Routes come from the build, so this holds for
 * any content.
 */
import AxeBuilder from '@axe-core/playwright';

import { brasa } from '../../src/brasa.config';
import { expect, test } from '../support/base';
import { setTheme, themes } from '../support/helpers';
import { representativeRoutes } from '../support/routes';

const routes = [
  ...representativeRoutes(brasa.locales.available.map((locale) => locale.code)),
  '/definitely-not-a-page',
];

for (const route of routes) {
  for (const theme of themes) {
    test(`${route} (${theme}) has zero axe violations`, async ({ page }) => {
      // Reduced motion: axe samples final colors, not a mid-fade frame.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route);
      await setTheme(page, theme);
      await page.evaluate(() => document.fonts.ready);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const summary = results.violations
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 5)}`)
        .join('; ');
      expect(results.violations, summary).toEqual([]);
    });
  }
}

test('the skip link is the first tab stop', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const href = await page.evaluate(() => document.activeElement?.getAttribute('href'));
  expect(href).toBe('#main');
});

// WCAG 2.5.3 (label in name). axe only checks this in an experimental rule,
// so it is asserted directly: a link whose aria-label replaces its visible
// text must still contain that text. Renaming `site.name` while keeping the
// wordmark used to break the logo link.
test('labelled links contain their visible text (WCAG 2.5.3)', async ({ page }) => {
  await page.goto('/');
  const links = await page.locator('a[aria-label]').evaluateAll((elements) =>
    elements.map((element) => ({
      label: (element.getAttribute('aria-label') ?? '').toLowerCase(),
      text: (element as HTMLElement).innerText
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+$/u, '')
        .trim(),
    })),
  );
  const visible = links.filter((link) => link.text !== '');
  expect(visible.length, 'no labelled link with visible text: the logo is missing').toBeGreaterThan(
    0,
  );
  const mismatched = visible.filter((link) => !link.label.includes(link.text));
  expect(mismatched).toEqual([]);
});

import { expect, test } from '../support/base';

import { toggleTheme } from '../support/helpers';

// Moved unchanged from tests/e2e/theme.spec.ts: it asserts the demo's Docs
// link and heading copy, so it lives with the demo suite (P2-11). The
// content-agnostic version is in tests/theme/theme-persistence.spec.ts.
test('the toggle persists and survives client-side navigation', async ({ page }) => {
  await page.goto('/');
  const initial = await page.evaluate(() => document.documentElement.dataset.theme);

  await toggleTheme(page);
  const flipped = initial === 'dark' ? 'light' : 'dark';
  await expect(page.locator('html')).toHaveAttribute('data-theme', flipped);

  // Soft navigation via the header nav (View Transitions keep the theme).
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Docs' }).click();
  await expect(page.locator('h1')).toContainText('yours');
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(flipped);

  const stored = await page.evaluate(() => localStorage.getItem('brasa:theme'));
  expect(stored).toBe(flipped);
});

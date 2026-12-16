/**
 * Theme invariants for interactive behaviour and weight, for any content:
 * search opens from the keyboard when enabled, and every page shape stays
 * under the 20 KB gzipped JavaScript budget (SPEC performance budget).
 */
import { gzipSync } from 'node:zlib';

import { brasa } from '../../src/brasa.config';
import { expect, test } from '../support/base';
import { representativeRoutes } from '../support/routes';

const routes = representativeRoutes(brasa.locales.available.map((locale) => locale.code));

test('Ctrl+K opens search with focus when enabled', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  const dialog = page.locator('dialog[data-search-dialog]');
  if (!brasa.features.search) {
    await expect(dialog).toHaveCount(0);
    return;
  }
  await expect(dialog).toHaveAttribute('open', '');
  await expect(dialog.locator('[data-search-input]')).toBeFocused();
});

const BUDGET_BYTES = 20 * 1024;

for (const route of routes) {
  test(`${route} ships under 20 KB of gzipped JavaScript`, async ({ page }) => {
    await page.goto(route);
    const scripts = await page.evaluate(() =>
      [...document.querySelectorAll('script:not([type="application/ld+json"])')].flatMap((el) => {
        const src = el.getAttribute('src');
        if (!src) return [{ code: el.textContent ?? '', src: '' }];
        return new URL(src, location.href).origin === location.origin ? [{ src, code: '' }] : [];
      }),
    );
    let total = 0;
    for (const script of scripts) {
      let code = script.code ?? '';
      if (script.src) {
        const response = await page.request.get(script.src);
        expect(response.status(), script.src).toBe(200);
        code = await response.text();
      }
      total += gzipSync(Buffer.from(code, 'utf8')).length;
    }
    expect(total).toBeLessThan(BUDGET_BYTES);
  });
}

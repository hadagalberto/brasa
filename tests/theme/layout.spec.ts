/**
 * Theme invariants for layout, independent of the demo copy:
 * - no horizontal overflow at 375 and 1440 px on any page shape;
 * - the footer link columns share one row on desktop for ANY column count
 *   (P2-7) and stack without overflow on phones;
 * - the newsletter input shows a real focus ring (P3-12.2);
 * - at most two fonts are preloaded (P3-12.4);
 * - internal links on the 404 never wear the external-link arrow (P3-12.3).
 */
import { brasa, featureEnabled } from '../../src/brasa.config';
import { expect, test } from '../support/base';
import { expectNoHorizontalOverflow } from '../support/helpers';
import { representativeRoutes } from '../support/routes';

const routes = representativeRoutes(brasa.locales.available.map((locale) => locale.code));

for (const width of [375, 1440] as const) {
  for (const route of routes) {
    test(`${route} has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      await expectNoHorizontalOverflow(page);
    });
  }
}

/** `top` of every footer link-column heading, rounded to the pixel. */
async function columnHeadingTops(page: import('@playwright/test').Page): Promise<number[]> {
  return page
    .locator('footer [data-footer-grid] > nav > h2')
    .evaluateAll((headings) => headings.map((h) => Math.round(h.getBoundingClientRect().top)));
}

test.describe('footer grid (P2-7)', () => {
  test('all configured link columns sit on one row at 1440px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const tops = await columnHeadingTops(page);
    // Every configured column with at least one enabled link is rendered:
    // 4 in the demo, 2 in the Acme scenario, 5 in the five-columns scenario.
    const configured = brasa.footer.columns.filter((column) =>
      column.links.some((link) => featureEnabled(link.href)),
    );
    expect(tops).toHaveLength(configured.length);
    expect(tops.length).toBeGreaterThan(0);
    // Hand-derived: one row means every heading starts at the same y (±2px).
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
  });

  for (const count of [2, 4, 5]) {
    test(`${count} columns still share one row at 1440px`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/');
      // Re-create what Footer.astro renders for `count` configured columns:
      // the same <nav> markup, repeated or trimmed, and `--footer-cols` set
      // to the column count (the only count-dependent output of the component).
      await page.evaluate((n) => {
        const grid = document.querySelector<HTMLElement>('footer [data-footer-grid]');
        if (!grid) throw new Error('footer grid missing');
        const columns = [...grid.querySelectorAll(':scope > nav')];
        const template = columns[columns.length - 1];
        if (!template) throw new Error('no footer columns');
        columns.slice(n).forEach((column) => column.remove());
        for (let index = columns.length; index < n; index += 1) {
          grid.append(template.cloneNode(true));
        }
        grid.style.setProperty('--footer-cols', String(n));
      }, count);
      const tops = await columnHeadingTops(page);
      expect(tops).toHaveLength(count);
      expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
      await expectNoHorizontalOverflow(page);
    });
  }

  test('columns stack on a 375px phone without overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/');
    const tops = await columnHeadingTops(page);
    if (tops.length > 1) {
      // Hand-derived: stacked columns have strictly increasing tops.
      for (let index = 1; index < tops.length; index += 1) {
        expect(tops[index]).toBeGreaterThan(tops[index - 1] ?? 0);
      }
    }
    await expectNoHorizontalOverflow(page);
  });
});

test('the newsletter input shows a 2px focus ring (P3-12.2)', async ({ page }) => {
  await page.goto('/');
  const input = page.locator('footer input[type="email"]');
  test.skip((await input.count()) === 0, 'no newsletter form configured');
  await input.focus();
  const ring = await input.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
      boxShadow: style.boxShadow,
    };
  });
  // WCAG 2.4.11/2.4.13: a visible indicator at least 2 CSS px thick.
  const outlined = ring.outlineStyle !== 'none' && ring.outlineWidth >= 2;
  expect(outlined || ring.boxShadow !== 'none', JSON.stringify(ring)).toBe(true);
});

test('at most two fonts are preloaded (P3-12.4)', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('link[rel="preload"][as="font"]').count()).toBeLessThanOrEqual(2);
});

test('internal links on the 404 page have no external-link arrow (P3-12.3)', async ({ page }) => {
  await page.goto('/definitely-not-a-page');
  const offenders = await page
    .locator('main a[href^="/"]')
    .evaluateAll((links) =>
      links
        .filter((link) => link.querySelector('svg[data-icon="arrow-up-right"]'))
        .map((link) => link.getAttribute('href')),
    );
  expect(offenders).toEqual([]);
});

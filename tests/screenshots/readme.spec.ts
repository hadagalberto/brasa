/**
 * README images (P2-9): six above-the-fold captures, written as WebP to
 * .github/assets/ and kept under 300 KB each. Run with `npm run screenshots`
 * against a fresh `npm run build`; commit the result after looking at it.
 */
import { statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

import { expect, test } from '../support/base';

const OUT_DIR = '.github/assets';
const MAX_BYTES = 300 * 1024;

const shots = [
  ['home', '/'],
  ['pricing', '/pricing'],
  ['docs-components', '/docs/components'],
] as const;

for (const [name, route] of shots) {
  for (const theme of ['dark', 'light'] as const) {
    test(`${name} ${theme}`, async ({ page }) => {
      await page.addInitScript((next) => {
        localStorage.setItem('brasa:theme', next);
      }, theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route);
      await page.evaluate(() => document.documentElement.setAttribute('data-capture', ''));
      await page.evaluate(() => document.fonts.ready);
      const png = await page.screenshot({ animations: 'disabled', caret: 'hide' });
      const file = join(OUT_DIR, `${name}-1440-${theme}.webp`);
      writeFileSync(file, await sharp(png).webp({ quality: 82, effort: 6 }).toBuffer());
      expect(statSync(file).size, file).toBeLessThan(MAX_BYTES);
    });
  }
}

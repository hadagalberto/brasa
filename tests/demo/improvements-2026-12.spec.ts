/**
 * Demo-site regressions for the 2026-12 improvement plan. Expected values are
 * hand-derived from the plan, brasa.config.ts and the MDX sources named in
 * each test; none is read back from the rendered output.
 */
import { brasa } from '../../src/brasa.config';
import { expect, sitePath, test } from '../support/base';

test.describe('P1-1 — internal links carry the base path', () => {
  test('blog breadcrumbs link to the localized home and index', async ({ page }) => {
    await page.goto('/blog/contrast-is-a-design-systems-quietest-luxury');
    const crumbs = page.locator('main nav ol a');
    await expect(crumbs.nth(0)).toHaveAttribute('href', sitePath('/'));
    await expect(crumbs.nth(1)).toHaveAttribute('href', sitePath('/blog'));

    await page.goto('/pt-br/blog/contrast-is-a-design-systems-quietest-luxury');
    await expect(crumbs.nth(0)).toHaveAttribute('href', sitePath('/pt-br/'));
    await expect(crumbs.nth(1)).toHaveAttribute('href', sitePath('/pt-br/blog'));
  });

  test('a Markdown link inside MDX content gets the base path', async ({ page }) => {
    // contrast-is-a-design-systems-quietest-luxury.mdx:58 links to
    // (/blog/oklch-or-how-i-stopped-guessing-colors) in its source.
    await page.goto('/blog/contrast-is-a-design-systems-quietest-luxury');
    const link = page.getByRole('link', { name: 'OKLCH, or how I stopped guessing colors' });
    await expect(link.first()).toHaveAttribute(
      'href',
      sitePath('/blog/oklch-or-how-i-stopped-guessing-colors'),
    );
  });

  test('the home CTA links to the styleguide under the base', async ({ page }) => {
    await page.goto('/');
    const prefixed = sitePath('/styleguide');
    expect(await page.locator(`main a[href="${prefixed}"]`).count()).toBeGreaterThan(0);
    if (prefixed !== '/styleguide') {
      expect(await page.locator('main a[href="/styleguide"]').count()).toBe(0);
    }
  });

  test('the 404 locale switcher never links to a /404/ route', async ({ page }) => {
    await page.goto('/pt-br/404/');
    const hrefs = await page
      .locator('header a[hreflang]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(hrefs.length).toBeGreaterThan(0);
    // Only 404.html exists; switching locale on the error page goes home.
    for (const href of hrefs) expect(href).not.toMatch(/404/);
    expect(hrefs).toContain(sitePath('/'));
  });
});

test.describe('P1-5 — footer socials', () => {
  test('socials only point at hosts the project controls', () => {
    // Declared here, not read from the config: adding a host must be a
    // reviewed change to this list.
    const allowedHosts = ['github.com'];
    for (const social of brasa.footer.socials ?? []) {
      if (social.icon === 'rss' || social.href.startsWith('/')) continue;
      expect(allowedHosts, social.href).toContain(new URL(social.href).host);
    }
  });

  test('the footer no longer links to discord.gg/brasa', async ({ page }) => {
    await page.goto('/');
    expect(await page.locator('a[href*="discord.gg"]').count()).toBe(0);
  });
});

test.describe('P2-6 — deployment tabs render real code blocks', () => {
  for (const route of ['/docs/deployment', '/pt-br/docs/deployment']) {
    test(`${route}: every host tab holds a SITE_URL code block`, async ({ page }) => {
      await page.goto(route);
      const tabs = page.locator('[data-tabs] [role="tab"]');
      // Hand-derived from deployment.mdx: GitHub Pages, Vercel, Netlify, Cloudflare.
      await expect(tabs).toHaveCount(4);
      for (let index = 0; index < 4; index += 1) {
        await tabs.nth(index).click();
        const id = await tabs.nth(index).getAttribute('aria-controls');
        const panel = page.locator(`#${id}`);
        await expect(panel).toBeVisible();
        const code = (await panel.locator('pre').first().innerText()).trim();
        expect(code.startsWith('SITE_URL='), code).toBe(true);
        expect(code).not.toContain('```');
      }
    });
  }
});

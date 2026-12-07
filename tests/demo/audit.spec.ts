import { expect, sitePath, test } from '../support/base';

test('Portuguese pages advertise their own feeds', async ({ page, request }) => {
  // HTML alternate links advertise an alternative for the current document.
  // https://html.spec.whatwg.org/multipage/links.html#link-type-alternate
  await page.goto('/pt-br/');
  for (const [type, path] of [
    ['application/rss+xml', '/pt-br/rss.xml'],
    ['application/feed+json', '/pt-br/feed.json'],
  ]) {
    await expect(page.locator(`link[rel="alternate"][type="${type}"]`)).toHaveAttribute(
      'href',
      sitePath(path),
    );
    expect((await request.get(path)).ok()).toBe(true);
  }
});

test('an interior pt-br path segment does not change the 404 language', async ({ page }) => {
  // Astro treats locale codes as route prefixes.
  // https://docs.astro.build/en/guides/internationalization/#routing
  const response = await page.goto('/missing/pt-br/section');
  expect(response?.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/pt-br/missing/section');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
});

test('keyboard scrolling within a tab panel keeps the active tab', async ({ page }) => {
  // The WAI tabs pattern assigns Home/End to a focused tab. While focus is in
  // the panel, those keys remain available for reading or scrolling its code.
  // https://www.w3.org/WAI/ARIA/apg/patterns/tabs/#keyboardinteraction
  for (const [path, selector] of [
    ['/docs/installation', '[data-tabs]'],
    ['/', '[data-code-tabs]'],
  ]) {
    await page.goto(path);
    const group = page.locator(selector).first();
    const first = group.getByRole('tab').first();
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await group.getByRole('tabpanel').first().press('End');
    await expect(first).toHaveAttribute('aria-selected', 'true');
  }
});

test('search preserves query text, counts results and only admits local links and plain marks', async ({
  page,
}) => {
  const results = [
    {
      url: '/docs/installation/',
      title: 'Fixture installation',
      excerpt: 'Café &amp; <mark class="ignored">prévia</mark> <b data-fixture>surplus</b>',
      sub_results: [
        {
          title: 'Fixture section',
          url: '/docs/installation/#requirements',
          anchor: { id: 'requirements' },
        },
        {
          title: 'Off-site section',
          url: '//example.invalid/#fixture',
          anchor: { id: 'fixture' },
        },
      ],
    },
    { url: '/docs/configuration/', title: 'Fixture configuration', excerpt: '<mark>field</mark>' },
    { url: '/pricing/', title: 'Fixture pricing', excerpt: 'cost' },
    { url: '//example.invalid/', title: 'Off-site page', excerpt: '' },
  ];
  await page.route('**/pagefind/pagefind.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `export async function search(query) {
        return { results: ${JSON.stringify(results)}.map((entry, index) => ({
          data: async () => index === 0 && query.startsWith('x')
            ? { ...entry, title: String(query.length) }
            : entry
        })) };
      }`,
    }),
  );

  await page.goto('/');
  await page.keyboard.press('Control+k');
  const input = page.locator('[data-search-input]');
  await expect(input).toBeFocused();
  await input.fill('café $&');
  // ECMAScript GetSubstitution assigns special meaning to $& only when the
  // replacement is a string, so the text shown here must preserve it literally.
  // https://tc39.es/ecma262/#sec-getsubstitution
  await expect(page.locator('[data-search-status]')).toHaveText('3 results for “café $&”');
  await expect(page.locator('[data-search-result]')).toHaveCount(3);
  const excerpt = page.locator('.search-result-excerpt').first();
  await expect(excerpt).toContainText('Café & prévia');
  await expect(excerpt.locator('mark')).toHaveText('prévia');
  await expect(excerpt.locator('mark[class], [data-fixture]')).toHaveCount(0);
  const section = page.getByRole('link', { name: 'Fixture section' });
  await expect(section).toHaveAttribute('href', sitePath('/docs/installation/#requirements'));
  await expect(page.getByRole('link', { name: /Off-site/ })).toHaveCount(0);
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-search-result]').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(section).toBeFocused();

  // Native maxlength governs typing. Assigning .value bypasses it, so the
  // island also bounds the string passed to the Pagefind module.
  await expect(input).toHaveAttribute('maxlength', '256');
  await input.evaluate((field: HTMLInputElement) => {
    field.value = 'x'.repeat(4096);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('.search-result-title').first()).toHaveText('256');
});

test('default forms keep synthetic submissions out of the URL and off the network', async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (
      route.request().isNavigationRequest() &&
      (url.search || route.request().method() !== 'GET')
    ) {
      calls.push(route.request().method());
      return route.abort();
    }
    return route.fallback();
  });
  await page.goto('/contact');
  const email = page.locator('[data-newsletter-input]');
  await email.fill('fixture@example.com');
  await email.locator('xpath=ancestor::form').getByRole('button', { name: 'Subscribe' }).click();
  // The default static newsletter is a demo. A valid entry gets local
  // confirmation without a request containing the address.
  await expect(page.locator('[data-newsletter-status]')).toHaveText(
    'Demo submission complete. No email was sent.',
  );
  await expect(email).toHaveValue('');

  await page.locator('#contact-name').fill('Fixture Reader');
  await page.locator('#contact-email').fill('fixture@invalid..example');
  await page.locator('#contact-topic').selectOption({ index: 1 });
  await page.locator('#contact-message').fill('This is a synthetic test message.');
  await page.locator('input[name="consent"]').check();
  const submit = page.locator('[data-contact-submit]');
  await submit.click();
  // https://html.spec.whatwg.org/multipage/input.html#email-state-(type=email)
  await expect(page.locator('#contact-email')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#contact-email')).toBeFocused();
  await page.locator('#contact-email').fill('fixture@example.com');
  await submit.click();
  await expect(page.locator('[data-contact-success]')).toBeVisible();
  expect(calls).toEqual([]);
  expect(new URL(page.url()).search).toBe('');
});

test('default forms have no network submission without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    await context.route('**/*', (route) =>
      new URL(route.request().url()).origin === new URL(baseURL ?? '').origin
        ? route.continue()
        : route.abort(),
    );
    const page = await context.newPage();
    await page.goto(sitePath('/contact'));
    // HTML's dialog submission algorithm returns when the form has no dialog
    // ancestor. Unlike GET, it does not navigate or serialize the form.
    // https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#form-submission-algorithm
    for (const selector of ['[data-contact-form]', 'form:has([data-newsletter-input])']) {
      await expect(page.locator(selector)).toHaveAttribute('method', 'dialog');
    }
  } finally {
    await context.close();
  }
});

test('a configured contact endpoint receives a validated POST', async ({ page }) => {
  await page.route('**/audit-contact-submit', (route) =>
    route.fulfill({ contentType: 'text/plain', body: 'Synthetic endpoint received the message' }),
  );
  await page.goto('/contact');
  await page.locator('[data-contact-form]').evaluate((form: HTMLFormElement, endpoint) => {
    form.dataset.contactAction = endpoint;
    form.method = 'post';
  }, sitePath('/audit-contact-submit'));
  await page.locator('#contact-name').fill('Fixture Reader');
  await page.locator('#contact-email').fill('fixture@example.com');
  await page.locator('#contact-topic').selectOption({ index: 1 });
  await page.locator('#contact-message').fill('This is a synthetic test message.');
  await page.locator('input[name="consent"]').check();

  // HTML form submission uses POST and URL-encoded named controls by default.
  // https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#form-submission-algorithm
  const [submission] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith('/audit-contact-submit')),
    page.locator('[data-contact-submit]').click(),
  ]);
  expect(submission.method()).toBe('POST');
  const submitted = new URLSearchParams(submission.postData() ?? '');
  expect(submitted.get('email')).toBe('fixture@example.com');
  expect(submitted.get('consent')).toBe('yes');
  await expect(page.locator('body')).toHaveText('Synthetic endpoint received the message');
});

test('the install copy button tolerates a browser with no Clipboard API', async ({ page }) => {
  // Clipboard is a secure-context API, so older or restricted browsers can
  // render the control without exposing navigator.clipboard.
  // https://www.w3.org/TR/clipboard-apis/#navigator-interface
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.name));
  await page.goto('/');
  await page.locator('[data-copy]').first().click();
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(errors).toEqual([]);
});

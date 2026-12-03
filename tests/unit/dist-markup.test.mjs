/**
 * P3-12.1 — content models in the built HTML. Only html-validate's
 * `element-permitted-content` rule runs: it is the one that catches what
 * shipped before (an <svg> chevron directly inside the breadcrumb <ol>,
 * where only <li> is allowed). Other rules are style choices, not bugs.
 *
 * Expressive Code's own markup is out of scope: it renders each line as a
 * <div> inside <code> and an icon <div> inside its copy <button>. Those come
 * from the dependency, render correctly everywhere, and are skipped by
 * selector (figure > pre > code, figure > div > button) so that everything
 * the theme itself writes is still checked.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { test } from 'node:test';

import { HtmlValidate } from 'html-validate';

import { walk } from './lib/dist.mjs';
import { DIST } from './lib/env.mjs';

const validator = new HtmlValidate({
  root: true,
  extends: [],
  elements: ['html5'],
  rules: { 'element-permitted-content': 'error' },
});

const THIRD_PARTY = /figure > (pre > code|div > button)( |$)/;

async function problems(html, name) {
  const report = await validator.validateString(html, name);
  return report.results.flatMap((result) =>
    result.messages
      .filter((message) => !THIRD_PARTY.test(message.selector ?? ''))
      .map((message) => `${name}:${message.line} ${message.message}`),
  );
}

test('the checker flags an <svg> directly inside an <ol>', async () => {
  const bad =
    '<!doctype html><html lang="en"><head><title>x</title></head><body><ol><li>a</li><svg></svg><li>b</li></ol></body></html>';
  const good =
    '<!doctype html><html lang="en"><head><title>x</title></head><body><ol><li>a <svg></svg></li><li>b</li></ol></body></html>';
  assert.equal((await problems(bad, 'bad.html')).length, 1);
  assert.deepEqual(await problems(good, 'good.html'), []);
});

test('every built page respects HTML content models', async () => {
  assert.ok(existsSync(DIST), `${DIST} does not exist — run the build first`);
  const pages = walk(DIST).filter((file) => file.endsWith('.html'));
  assert.ok(pages.length >= 10, `only ${pages.length} pages`);
  const found = [];
  for (const file of pages) {
    found.push(...(await problems(readFileSync(file, 'utf8'), relative(DIST, file))));
  }
  assert.deepEqual(found.slice(0, 20), [], `${found.length} content-model errors`);
});

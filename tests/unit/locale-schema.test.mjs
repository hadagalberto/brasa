/**
 * P2-10: the content schema's `lang` enum comes from brasa.locales, so a
 * third locale needs no schema edit. Expected values are written by hand.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { localeSchema, stripLocaleFolder } from '../../src/lib/locale-schema.mjs';

test('a config with a third locale accepts lang: es', () => {
  const lang = localeSchema(['en', 'pt-br', 'es'], 'en');
  assert.equal(lang.parse('es'), 'es');
  assert.equal(lang.parse('pt-br'), 'pt-br');
  assert.equal(lang.parse(undefined), 'en');
});

test('a locale that is not configured is rejected', () => {
  const lang = localeSchema(['en', 'pt-br'], 'en');
  assert.equal(lang.safeParse('es').success, false);
  assert.equal(lang.safeParse('EN').success, false);
});

test('the default locale must be one of the configured codes', () => {
  assert.throws(() => localeSchema(['en'], 'fr'), /"fr" is not in \[en\]/);
  assert.throws(() => localeSchema([], 'en'), /empty/);
});

test('locale folders are stripped from collection ids, other folders are not', () => {
  const codes = ['en', 'pt-br', 'es'];
  assert.equal(stripLocaleFolder('pt-br/oklch', codes), 'oklch');
  assert.equal(stripLocaleFolder('es/oklch', codes), 'oklch');
  assert.equal(stripLocaleFolder('oklch', codes), 'oklch');
  assert.equal(stripLocaleFolder('guides/oklch', codes), 'guides/oklch');
});

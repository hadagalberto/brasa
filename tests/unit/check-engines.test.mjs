/**
 * P1-4 — the engines guard. Lower bounds are worked out by hand from npm's
 * range grammar: `^20.19.0 || ^22.13.0 || >=24` admits 20.19.0 at the lowest,
 * `>22` starts just above 22.0.0, and `<24` has no lower bound at all.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkEngines, lowerBound } from '../../scripts/check-engines.mjs';

test('lowerBound', () => {
  assert.deepEqual(lowerBound('>=22.23.4'), [22, 23, 4]);
  assert.deepEqual(lowerBound('^20.19.0 || ^22.13.0 || >=24'), [20, 19, 0]);
  assert.deepEqual(lowerBound('^22.22.3 || ^24.16.0 || >=26.3.0'), [22, 22, 3]);
  assert.deepEqual(lowerBound('>=20.19'), [20, 19, 0]);
  assert.deepEqual(lowerBound('22.x'), [22, 0, 0]);
  assert.deepEqual(lowerBound('>22'), [22, 0, 1]);
  assert.deepEqual(lowerBound('>=18 <23'), [18, 0, 0]);
  assert.deepEqual(lowerBound('18 - 20'), [18, 0, 0]);
  assert.equal(lowerBound('<24'), null);
  assert.equal(lowerBound('*'), null);
  assert.equal(lowerBound(undefined), null);
});

test('package.json engines are at least as strict as every direct dependency', () => {
  const { problems } = checkEngines('.');
  assert.deepEqual(problems, []);
});

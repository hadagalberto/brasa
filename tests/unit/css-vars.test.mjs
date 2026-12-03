/**
 * Every `var(--name)` in the theme sources must refer to a custom property
 * that something defines. An undefined one makes the whole declaration
 * invalid at computed-value time, so the colour silently disappears: before
 * P2-9 the blockquote border, the text selection, the callout borders and
 * the search highlight all used `--ember-*` while the tokens are named
 * `--color-ember-*`, and none of them painted.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const SOURCE = /\.(css|astro|ts|mjs)$/;

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return SOURCE.test(entry.name) ? [path] : [];
  });
}

/** Names defined anywhere (`--x:` in CSS or style attributes, setProperty in
 *  scripts) and names read through `var()`, each with its first file. */
export function customProperties(files) {
  const defined = new Set();
  const used = new Map();
  for (const { path, text } of files) {
    for (const match of text.matchAll(/(--[\w-]+)\s*:/g)) defined.add(match[1]);
    for (const match of text.matchAll(/setProperty\(\s*['"`](--[\w-]+)/g)) defined.add(match[1]);
    for (const match of text.matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (!used.has(match[1])) used.set(match[1], path);
    }
  }
  return { defined, used };
}

/** `var(--x)` names with no definition, ignoring template-built names such
 *  as `--color-ember-${step}` (the regex stops at `$`, leaving a trailing -). */
export function undefinedProperties(files) {
  const { defined, used } = customProperties(files);
  return [...used]
    .filter(([name]) => !defined.has(name) && !name.endsWith('-'))
    .map(([name, path]) => `${name} (${path})`);
}

test('the checker flags a var() with no definition', () => {
  const files = [
    { path: 'a.css', text: ':root { --color-ember-500: red; }' },
    { path: 'b.css', text: 'p { color: var(--ember-500); border-color: var(--color-ember-500); }' },
    { path: 'c.astro', text: '<p style={`--i: ${n}`} /><style>p { delay: var(--i); }</style>' },
    { path: 'd.ts', text: "el.style.setProperty('--cols', '3'); const w = 'var(--cols)';" },
    { path: 'e.astro', text: '<i style={`color: var(--color-ember-${step})`} />' },
  ];
  assert.deepEqual(undefinedProperties(files), ['--ember-500 (b.css)']);
});

test('every var() in src/ refers to a defined custom property', () => {
  const files = sourceFiles('src').map((path) => ({ path, text: readFileSync(path, 'utf8') }));
  assert.ok(files.length > 20, 'expected to scan the theme sources');
  assert.deepEqual(undefinedProperties(files), []);
});

/**
 * MDX frontmatter guard.
 *
 * Astro parses YAML frontmatter at build time, but a misplaced `import` line
 * next to the closing `---` produces a confusing failure deep in the build.
 * This check fails early with the exact file and line, and runs on Windows and
 * Linux identically (see .gitattributes for LF enforcement).
 *
 * It also rejects a code fence that does not start its own line, such as
 * "```bash SITE_URL=… ``` The included workflow…". A reflowed fence like that
 * renders as one inline code span running into the prose (P2-6). Fences must
 * open and close on their own lines.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = join(process.cwd(), 'src', 'content');
const FIELD = /^[A-Za-z_][\w-]*\s*:/;
const CONTINUATION = /^\s+(?:-\s+|\S)/;
const DELIMITER = /^---[ \t]*$/;
const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;
const FENCE_LANGUAGE = /^\w[\w+-]*[ \t]/;
const MAX_DIAGNOSTICS = 20;
const problems = [];
let count = 0;
let problemCount = 0;

function report(message) {
  problemCount += 1;
  if (problems.length < MAX_DIAGNOSTICS) problems.push(message);
}

async function* mdxFiles(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* mdxFiles(path);
    else if (/\.mdx?$/.test(entry.name)) yield path;
  }
}

for await (const file of mdxFiles(root)) {
  count += 1;
  const name = relative(process.cwd(), file).replaceAll('\\', '/');
  const lines = (await readFile(file, 'utf8')).replace(/^\uFEFF/, '').split(/\r?\n/);

  if (!DELIMITER.test(lines[0])) {
    report(`${name}:1 — missing opening frontmatter delimiter '---'`);
    continue;
  }

  const closing = lines.findIndex((line, index) => index > 0 && DELIMITER.test(line));
  if (closing === -1) {
    report(`${name}:1 — missing closing frontmatter delimiter '---'`);
    continue;
  }

  for (let index = 1; index < closing; index += 1) {
    const line = lines[index];
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (FIELD.test(line) || CONTINUATION.test(line)) continue;
    report(
      `${name}:${index + 1} — invalid frontmatter line (imports belong AFTER the closing '---' at line ${closing + 1}): ${line.trim().slice(0, 100)}`,
    );
  }

  let openFence = '';
  for (let index = closing + 1; index < lines.length; index += 1) {
    const line = lines[index];
    const match = FENCE.exec(line);
    if (!match) continue;
    const [, fence, rest] = match;
    if (openFence) {
      if (fence.startsWith(openFence) && !rest.trim()) openFence = '';
    } else if (fence[0] === '`' && FENCE_LANGUAGE.test(rest) && rest.includes('```')) {
      report(
        `${name}:${index + 1} — code fence after other text; put \`\`\` on its own line: ${line.trim().slice(0, 100)}`,
      );
    } else if (fence[0] === '~' || !rest.includes('`')) {
      openFence = fence;
    }
  }
}

if (problemCount > 0) {
  console.error(`MDX check failed (${problemCount} problem(s)):\n`);
  for (const problem of problems) console.error(`  - ${problem}`);
  if (problemCount > problems.length) console.error(`  - ${problemCount - problems.length} more`);
  process.exit(1);
}

console.log(`MDX frontmatter and code fences valid in ${count} file(s).`);

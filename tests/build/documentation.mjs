import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';

import { resolveSite } from '../../src/lib/site-url.mjs';

function fences(file) {
  const source = readFileSync(file, 'utf8');
  const pattern = /^([ \t]*)(`{3,})([\w-]+)[^\n]*\n([\s\S]*?)^[ \t]*\2[ \t]*$/gm;
  return Array.from(source.matchAll(pattern), ([, indent, , language, body]) => ({
    file,
    language,
    body: body
      .split('\n')
      .map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line))
      .join('\n')
      .trim(),
  }));
}

export function documentationExamples(root, lang) {
  const docs = join(root, 'src/content/docs', lang === 'en' ? '' : 'pt-br');
  const readme = join(root, lang === 'en' ? 'README.md' : 'README.pt-BR.md');
  return [
    readme,
    ...readdirSync(docs)
      .filter((file) => file.endsWith('.mdx'))
      .map((file) => join(docs, file)),
  ].flatMap(fences);
}

function withLocale(source, lang) {
  return source.replace(/^---\n/, `---\nlang: ${lang}\n`);
}

/** Build the literal authored snippets rather than duplicating them in fixtures. */
export function installDocumentationExamples(root, lang) {
  const examples = documentationExamples(root, lang);
  const folder = lang === 'en' ? '' : 'pt-br';
  const content = (collection, file) => join(root, 'src/content', collection, folder, file);
  const author = examples.find(({ language }) => language === 'json');
  assert.ok(author, 'documented author example is missing');
  const authorRecord = JSON.parse(author.body);
  assert.equal(authorRecord.name, 'Example Author');
  writeFileSync(
    content('authors', 'example-author.json'),
    JSON.stringify({ ...authorRecord, lang }),
  );

  const frontmatter = examples.filter(
    ({ language, body }) => language === 'mdx' && body.startsWith('---'),
  );
  assert.equal(frontmatter.length, 2, 'the manual provides one blog record and one doc record');
  for (const example of frontmatter) {
    const collection = example.body.includes('\npubDate:') ? 'blog' : 'docs';
    // Both manuals show paths from the collection root. The translated
    // fixture is one directory deeper and uses the equivalent import path.
    const source = folder
      ? example.body.replaceAll("'../../components/", "'../../../components/")
      : example.body;
    writeFileSync(
      content(collection, 'audit-authoring-example.mdx'),
      withLocale(source, lang) + '\n',
    );
  }

  const mdx = examples.filter(
    ({ language, body }) => language === 'mdx' && !body.startsWith('---'),
  );
  const imports = mdx.filter(({ body }) => body.startsWith('import ')).map(({ body }) => body);
  const names = [
    ...new Set(imports.flatMap((line) => line.match(/\{([\s\S]*?)\}/)?.[1].match(/\w+/g) ?? [])),
  ];
  const up = folder ? '../../..' : '../..';
  const componentDemo = [
    '---',
    `lang: ${lang}`,
    'title: Synthetic documentation examples',
    'description: Compiles the component examples printed in the manual.',
    'group: Resources',
    'order: 999',
    '---',
    '',
    `import { ${names.join(', ')} } from '${up}/components/mdx';`,
    `import { docLink as docsHref } from '${up}/lib/doc-link';`,
    `export const docLink = (slug) => docsHref(slug, '${lang}');`,
    '',
    ...mdx.filter(({ body }) => !body.startsWith('import ')).flatMap(({ body }) => [body, '']),
  ].join('\n');
  writeFileSync(content('docs', 'audit-mdx-examples.mdx'), componentDemo);

  const rendered = examples.filter(
    ({ language }) => language === 'astro' || language === 'html' || language === 'css',
  );
  for (const [index, example] of rendered.entries()) {
    const filename = `audit-examples-${lang}-${index}.astro`;
    const css = example.body.startsWith('--') ? `:root { ${example.body} }` : example.body;
    const source =
      example.language === 'css' ? `<style is:inline>\n${css}\n</style>` : example.body;
    writeFileSync(join(root, 'src/pages', filename), `${source}\n`);
  }
  return rendered.length;
}

export function validateCommandExamples(examples, scripts) {
  const scaffold = /^npm create astro@latest -- --template hadagalberto\/brasa(?: [\w-]+)?$/;
  for (const { body, language, file } of examples) {
    if (language === 'ts') {
      const source = /^\s*(?:\/\/[^\n]*\n\s*)?(nav|locales|colors):/.test(body)
        ? `const options = { ${body} };`
        : body;
      const diagnostics = ts.transpileModule(source, {
        reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
      }).diagnostics;
      assert.deepEqual(diagnostics, [], `invalid TypeScript example in ${file}`);
      continue;
    }
    if (!['sh', 'bash'].includes(language)) continue;
    const lines = body.split('\n').map((line) => line.trim());
    const settings = {};
    for (const line of lines) {
      if (!line || line.startsWith('#')) continue;
      let command = line.replace(/\s+#.*$/, '');
      for (const assignment of command
        .match(/^(?:(?:SITE_URL|PAGES_BASE_PATH)=[^\s]+\s*)+/)?.[0]
        .trim()
        .split(/\s+/) ?? []) {
        const [key, value] = assignment.split('=');
        settings[key] = value;
        command = command.slice(assignment.length).trimStart();
      }
      if (!command) {
        // Standalone assignments are configuration-panel values. A shell
        // build must receive its settings on the command or via export.
        assert.ok(
          lines.every((entry) => !entry.startsWith('npm ')),
          file,
        );
        continue;
      }
      const script = command.match(/^npm run ([\w:-]+)$/)?.[1];
      if (script) assert.ok(Object.hasOwn(scripts, script), `${file}: unknown script ${script}`);
      else
        assert.match(
          command,
          new RegExp(
            `^(?:${scaffold.source.slice(1, -1)}|git clone https://github\\.com/hadagalberto/brasa\\.git|cd [\\w-]+|npm (?:ci|install|test)|pnpm (?:dev|install --config\\.shamefully-hoist=true))$`,
          ),
          file,
        );
    }
    if (settings.SITE_URL) {
      // Host examples are parsed without contacting the provider. SITE_URL
      // supplies the origin and PAGES_BASE_PATH is the deployment subpath.
      const site = resolveSite(settings);
      assert.equal(site.site, new URL(settings.SITE_URL).origin);
      assert.deepEqual(site.warnings, []);
    }
  }
}

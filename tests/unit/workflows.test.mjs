/**
 * Workflow invariants (P1-4, P2-9, P2-11, P3-12.5), checked on the parsed YAML.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { parse } from 'yaml';

const read = (file) => readFileSync(file, 'utf8');

test('deploy.yml takes base path and site URL from configure-pages', () => {
  const text = read('.github/workflows/deploy.yml');
  // A hardcoded repository name breaks every fork and renamed repository.
  assert.ok(!text.includes('/brasa'), 'deploy.yml must not hardcode /brasa');

  const steps = parse(text).jobs.build.steps;
  const pagesIndex = steps.findIndex((step) => /actions\/configure-pages@/.test(step.uses ?? ''));
  assert.ok(pagesIndex >= 0, 'configure-pages step missing');
  const id = steps[pagesIndex].id;
  assert.ok(id, 'configure-pages step needs an id to read its outputs');

  const buildIndex = steps.findIndex((step) => /npm run build/.test(step.run ?? ''));
  assert.ok(buildIndex > pagesIndex, 'configure-pages must run before the build');
  const env = steps[buildIndex].env ?? {};
  assert.ok(
    String(env.PAGES_BASE_PATH).includes(`steps.${id}.outputs.base_path`),
    env.PAGES_BASE_PATH,
  );
  assert.ok(String(env.SITE_URL).includes(`steps.${id}.outputs.base_url`), env.SITE_URL);
});

test('ci.yml runs with a read-only token, timeouts and cancel-in-progress', () => {
  const ci = parse(read('.github/workflows/ci.yml'));
  assert.deepEqual(ci.permissions, { contents: 'read' });
  assert.equal(ci.concurrency?.['cancel-in-progress'], true);
  assert.ok(String(ci.concurrency?.group).includes('github.ref'));
  for (const [name, job] of Object.entries(ci.jobs)) {
    assert.ok(Number(job['timeout-minutes']) > 0, `job ${name} has no timeout-minutes`);
    assert.ok(Number(job['timeout-minutes']) <= 30, `job ${name} timeout above 30 minutes`);
  }
});

test('ci.yml tests Node 22 on every OS and Node 24 on Linux', () => {
  const matrix = parse(read('.github/workflows/ci.yml')).jobs.quality.strategy.matrix;
  const combos = [
    ...matrix.os.flatMap((os) => matrix.node.map((node) => `${os}/${node}`)),
    ...(matrix.include ?? []).map((entry) => `${entry.os}/${entry.node}`),
  ];
  for (const os of ['ubuntu-latest', 'macos-latest', 'windows-latest']) {
    assert.ok(combos.includes(`${os}/22`), `${os} on Node 22 missing`);
  }
  assert.ok(combos.includes('ubuntu-latest/24'), 'Node 24 on Linux missing');
});

test('ci.yml runs every suite and checks the tree stays clean', () => {
  const ci = parse(read('.github/workflows/ci.yml'));
  const runs = (job) => (ci.jobs[job]?.steps ?? []).map((step) => step.run ?? '').join('\n');
  const quality = runs('quality');
  for (const command of [
    'npm run check:engines',
    'npm run format:check',
    'npm run lint',
    'npm run check',
    'npm run test:unit',
    'npm run build',
    'npm run test:links',
    'npx playwright test',
  ]) {
    assert.ok(quality.includes(command), `quality job does not run ${command}`);
  }
  // P2-6: Prettier runs, then the fence check, so a reflow cannot slip in.
  const formatIndex = quality.search(/npm run format\n/);
  assert.ok(formatIndex >= 0, 'quality job does not run npm run format');
  assert.ok(quality.indexOf('npm run verify:mdx') > formatIndex, 'verify:mdx must follow format');
  const testIndex = quality.indexOf('npx playwright test');
  const cleanIndex = quality.indexOf('test -z "$(git status --porcelain)"');
  assert.ok(cleanIndex > testIndex, 'the clean-tree check must run after the tests');
  // P2-9: the visual suite runs on Linux against committed baselines, and the
  // tree must still be clean afterwards (no baseline is written).
  const visual = ci.jobs.quality.steps.find((step) =>
    (step.run ?? '').includes('playwright.visual.config.ts'),
  );
  assert.ok(visual, 'quality job does not run the visual suite');
  assert.equal(visual.if, "runner.os == 'Linux'");
  assert.ok(!visual.run.includes('--update-snapshots'), 'CI must never rewrite baselines');
  assert.ok(cleanIndex > quality.indexOf('playwright.visual.config.ts'));

  assert.ok(runs('base-path').includes('npm run test:links'));
  assert.equal(ci.jobs['base-path'].env.PAGES_BASE_PATH, '/brasa');
  assert.equal(ci.jobs.minimal.env.BRASA_FEATURES, 'none');
  assert.ok(runs('minimal').includes('npm run test:theme'));
  assert.ok(runs('build-tests').includes('npm run test:build'));
});

test('ci.yml runs the P2-11 and P2-7 template scenarios on a fresh checkout', () => {
  const job = parse(read('.github/workflows/ci.yml')).jobs.template;
  assert.deepEqual(job.strategy.matrix.scenario, ['acme', 'reset', 'five-columns']);
  const runs = job.steps.map((step) => step.run ?? '').join('\n');
  assert.ok(runs.includes('node tests/variants/acme-scenario.mjs'));
  assert.ok(runs.includes('npm run reset'));
  assert.ok(runs.includes('node tests/variants/five-columns-scenario.mjs'));
  assert.ok(runs.indexOf('npm run build') < runs.indexOf('npm run test:theme'));
});

test('the visual baseline workflow is manual, read-only and checks sensitivity', () => {
  const text = read('.github/workflows/visual-baselines.yml');
  const workflow = parse(text);
  assert.deepEqual(Object.keys(workflow.on), ['workflow_dispatch']);
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  assert.ok(text.includes('--update-snapshots'));
  assert.ok(text.includes('--color-ember-500: oklch(0.675 '));
});

test('dependabot watches npm and GitHub Actions', () => {
  const config = parse(read('.github/dependabot.yml'));
  const ecosystems = config.updates.map((update) => update['package-ecosystem']).sort();
  assert.deepEqual(ecosystems, ['github-actions', 'npm']);
});

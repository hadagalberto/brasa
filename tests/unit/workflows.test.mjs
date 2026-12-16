/**
 * Workflow invariants (P1-4, P2-9, P2-11, P3-12.5), checked on the parsed YAML.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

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

test('ci.yml tests all branches on push and pull request and supports manual runs', () => {
  // https://docs.github.com/actions/how-tos/writing-workflows/choosing-when-your-workflow-runs/triggering-a-workflow
  const { on } = parse(read('.github/workflows/ci.yml'));
  assert.deepEqual(on, { push: null, pull_request: null, workflow_dispatch: null });
});

test('Lighthouse reports retain all routes and both device presets', () => {
  // https://googlechrome.github.io/lighthouse-ci/docs/configuration.html#reportfilenamepattern
  // The vendor expands PATHNAME, DATETIME and EXTENSION only with %% delimiters.
  for (const preset of ['mobile', 'desktop']) {
    const module = { exports: {} };
    runInNewContext(
      read('lighthouserc.cjs'),
      {
        module,
        process: { env: { BRASA_LH_PRESET: preset } },
      },
      { timeout: 1000 },
    );
    const { collect, upload } = module.exports.ci;
    assert.equal(collect.url.length, 4);
    assert.equal(collect.numberOfRuns, 3);
    assert.equal(upload.target, 'filesystem');
    assert.equal(upload.outputDir, `.lighthouseci/${preset}`);
    for (const name of ['PATHNAME', 'DATETIME', 'EXTENSION']) {
      assert.ok(upload.reportFilenamePattern.includes(`%%${name}%%`), name);
    }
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

/*
 * Review finding (2026-12, deploy opt-in): deploy.yml ran on every push to
 * main, and scaffolds copied with degit/create-astro inherited it, so an
 * adopter's first push tried to publish to Pages. The guard below must be
 * true for the maintainer's demo repository and false for any other
 * repository unless the adopter opts in.
 *
 * Oracle: a small evaluator for the subset of the GitHub Actions expression
 * language the guard uses (`==`, `&&`, `||`, parentheses, string literals and
 * context paths). Per the GitHub docs ("Expressions → Operators"), `==` on
 * strings ignores case, and a missing context value is null, which never
 * equals a non-empty string.
 */
function evaluate(expression, context) {
  const tokens = expression.match(/\(|\)|&&|\|\||==|'[^']*'|[A-Za-z_][\w.-]*/g) ?? [];
  let index = 0;
  const peek = () => tokens[index];
  const next = () => tokens[index++];
  const lookup = (path) =>
    path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), context);
  function operand() {
    const token = next();
    if (token === '(') {
      const value = or();
      assert.equal(next(), ')', `unbalanced parentheses in ${expression}`);
      return value;
    }
    if (token.startsWith("'")) return token.slice(1, -1);
    return lookup(token) ?? null;
  }
  function comparison() {
    const left = operand();
    if (peek() !== '==') return Boolean(left);
    next();
    const right = operand();
    if (typeof left === 'string' && typeof right === 'string') {
      return left.toLowerCase() === right.toLowerCase();
    }
    return left === right;
  }
  function and() {
    let value = comparison();
    while (peek() === '&&') {
      next();
      value = comparison() && value;
    }
    return value;
  }
  function or() {
    let value = and();
    while (peek() === '||') {
      next();
      value = and() || value;
    }
    return value;
  }
  const result = or();
  assert.equal(index, tokens.length, `unparsed tokens in ${expression}`);
  return result;
}

function runContext({ owner, name, event = 'push', vars = {} }) {
  return {
    github: {
      repository: `${owner}/${name}`,
      repository_owner: owner,
      event_name: event,
      event: { repository: { name, owner: { login: owner } } },
    },
    vars,
  };
}

test('deploy.yml deploys the maintainer demo and nothing else by default', () => {
  const workflow = parse(read('.github/workflows/deploy.yml'));
  const guard = String(workflow.jobs.build.if ?? '').replace(/^\$\{\{|\}\}$/g, '');
  assert.ok(guard.trim(), 'the build job needs an `if:` guard');
  const runs = (context) => evaluate(guard, context);

  // The maintainer's demo keeps deploying on every push to main.
  assert.equal(runs(runContext({ owner: 'hadagalberto', name: 'brasa' })), true);
  assert.equal(runs(runContext({ owner: 'HadaGalberto', name: 'Brasa' })), true);
  // A scaffold or fork does not, whatever it is called.
  assert.equal(runs(runContext({ owner: 'acme', name: 'site' })), false);
  assert.equal(runs(runContext({ owner: 'acme', name: 'brasa' })), false);
  assert.equal(runs(runContext({ owner: 'hadagalberto', name: 'other' })), false);
  assert.equal(
    runs(runContext({ owner: 'acme', name: 'site', vars: { DEPLOY_PAGES: 'no' } })),
    false,
  );
  // ...until the adopter opts in with the repository variable, or runs it by hand.
  assert.equal(
    runs(runContext({ owner: 'acme', name: 'site', vars: { DEPLOY_PAGES: 'true' } })),
    true,
  );
  assert.equal(runs(runContext({ owner: 'acme', name: 'site', event: 'workflow_dispatch' })), true);

  // Every other job waits for the guarded build, so a skipped build skips it.
  for (const [name, job] of Object.entries(workflow.jobs)) {
    if (name === 'build') continue;
    assert.ok([job.needs].flat().includes('build'), `job ${name} must need build`);
  }
});

test('both READMEs and deployment docs tell adopters how to turn deploy on', () => {
  for (const file of [
    'README.md',
    'README.pt-BR.md',
    'src/content/docs/deployment.mdx',
    'src/content/docs/pt-br/deployment.mdx',
  ]) {
    // `npm run reset` removes the Deployment docs pages (it keeps only
    // installation.mdx), and adopters run this suite in their own CI.
    if (!existsSync(file)) continue;
    const text = read(file);
    assert.ok(text.includes('DEPLOY_PAGES'), `${file} does not mention DEPLOY_PAGES`);
    assert.ok(
      !/deploy correctly with no edits|publicam sem edições|deploy without edits/.test(text),
      file,
    );
  }
});

/**
 * Scratch copies of the theme for build tests and template scenarios: every
 * tracked or untracked-but-not-ignored file is copied to tmp/scratch-<name>,
 * and node_modules is linked (a junction on Windows), so a test can edit
 * content or config and build without touching the working tree.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const URL_VARS = [
  'SITE_URL',
  'PAGES_BASE_PATH',
  'BASE_PATH',
  'VERCEL',
  'VERCEL_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'NETLIFY',
  'URL',
  'CF_PAGES',
  'CF_PAGES_URL',
  'BRASA_FEATURES',
  'BRASA_SOCIALS',
  'CONTACT_FORM_ACTION',
];

/** The current environment minus every variable that changes the build. */
export function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of URL_VARS) delete env[key];
  return { ...env, ...extra };
}

export function makeScratch(name, repo = process.cwd()) {
  const root = resolve(repo, 'tmp', `scratch-${name}`);
  rmSync(root, { recursive: true, force: true });
  const listed = spawnSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    {
      cwd: repo,
      encoding: 'utf8',
      timeout: 15_000,
      maxBuffer: 1024 * 1024,
    },
  );
  if (listed.status !== 0) throw new Error(`git ls-files failed: ${listed.stderr}`);
  for (const file of listed.stdout.split('\0').filter(Boolean)) {
    const source = join(repo, file);
    // Staged deletions are still listed by --cached; skip what is gone.
    if (!existsSync(source)) continue;
    const target = join(root, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target);
  }
  symlinkSync(join(repo, 'node_modules'), join(root, 'node_modules'), 'junction');
  return root;
}

/** `npm run build` without npm: the same three steps, in `cwd`. */
export function buildIn(cwd, env) {
  const steps = [
    ['scripts/verify-mdx.mjs'],
    ['node_modules/astro/bin/astro.mjs', 'build'],
    ['scripts/prepare-pagefind.mjs'],
  ];
  let output = '';
  for (const args of steps) {
    const result = spawnSync(process.execPath, args, {
      cwd,
      env,
      encoding: 'utf8',
      timeout: 120_000,
      maxBuffer: 2 * 1024 * 1024,
    });
    output += `${result.stdout}\n${result.stderr}`;
    if (result.status !== 0) {
      throw new Error(
        `${args.join(' ')} failed in ${cwd}:\n${result.error?.message ?? ''}\n${output.slice(-4000)}`,
      );
    }
  }
  return output;
}

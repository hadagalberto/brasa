/**
 * Engines guard (P1-4).
 *
 * Fails when the lower bound of `engines.node` in package.json is lower than
 * the lower bound any direct dependency (or devDependency) declares in its own
 * `engines.node`. A project that claims Node 20 while Astro needs 22.23.4
 * installs with warnings and then fails to build.
 *
 * Dependency-free on purpose (no `semver`): it only needs the lowest version
 * each range admits, which for the range shapes npm packages use (`>=a`,
 * `^a`, `~a`, `a`, `a.x`, `a - b`, joined by `||`) is the first version
 * literal of each alternative.
 *
 * Usage: node scripts/check-engines.mjs [projectDir]
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Parse "22", "22.23", "22.23.4", "v22.x" into [major, minor, patch]. */
export function parseVersion(text) {
  const match = String(text).match(/v?(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?/i);
  if (!match) return null;
  const part = (value) => (value === undefined || /[x*]/i.test(value) ? 0 : Number(value));
  return [Number(match[1]), part(match[2]), part(match[3])];
}

export function compareVersions(a, b) {
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

/**
 * Lowest Node version a range admits, or null when the range has no lower
 * bound (`*`, `<24`, empty).
 */
export function lowerBound(range) {
  if (!range || !String(range).trim() || String(range).trim() === '*') return null;
  let lowest = null;
  for (const alternative of String(range).split('||')) {
    const comparators = alternative.trim().split(/\s+/).filter(Boolean);
    let bound = null;
    for (let index = 0; index < comparators.length; index += 1) {
      const comparator = comparators[index];
      if (/^</.test(comparator)) continue; // upper bound only
      if (comparator === '-') continue; // hyphen range: the left side counts
      if (index > 0 && comparators[index - 1] === '-') continue;
      const version = parseVersion(comparator.replace(/^(>=|>|=|\^|~)/, ''));
      if (!version) continue;
      if (comparator.startsWith('>') && !comparator.startsWith('>=')) version[2] += 1;
      if (!bound || compareVersions(version, bound) > 0) bound = version;
    }
    if (!bound) return null; // an alternative with no lower bound admits anything
    if (!lowest || compareVersions(bound, lowest) < 0) lowest = bound;
  }
  return lowest;
}

export function checkEngines(projectDir) {
  const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8'));
  const own = lowerBound(pkg.engines?.node);
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  const problems = [];
  let strictest = null;
  for (const name of names) {
    const file = join(projectDir, 'node_modules', name, 'package.json');
    if (!existsSync(file)) {
      problems.push(`${name}: not installed (run npm ci first)`);
      continue;
    }
    const range = JSON.parse(readFileSync(file, 'utf8')).engines?.node;
    const bound = lowerBound(range);
    if (!bound) continue;
    if (!strictest || compareVersions(bound, strictest.bound) > 0) {
      strictest = { name, range, bound };
    }
    if (!own || compareVersions(own, bound) < 0) {
      problems.push(`${name} requires node ${range}, package.json allows ${pkg.engines?.node}`);
    }
  }
  return { own: pkg.engines?.node, strictest, problems };
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename);
if (invokedDirectly) {
  const { own, strictest, problems } = checkEngines(resolve(process.argv[2] ?? '.'));
  if (problems.length > 0) {
    console.error(`engines.node "${own}" is looser than the dependencies allow:`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log(
    `engines.node "${own}" satisfies every direct dependency` +
      (strictest ? ` (strictest: ${strictest.name} ${strictest.range}).` : '.'),
  );
}

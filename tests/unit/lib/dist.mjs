/**
 * Dependency-free reader for a built `dist/` folder.
 *
 * It extracts every URL a browser, feed reader or crawler would follow from
 * the generated HTML, XML and JSON files, and resolves internal URLs back to
 * files on disk. The deploy base path and the site origin are INPUTS (the same
 * values the build received). They are never inferred from the built output,
 * so the output cannot vouch for itself.
 *
 * Plain Node ESM on purpose: it runs on every Node version in the CI matrix
 * without a TypeScript loader or third-party HTML parser.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** Normalise a base path to '' (root) or '/segment' (no trailing slash). */
export function normalizeBase(value) {
  const trimmed = String(value ?? '/').replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}` : '';
}

/** Every file under `dir`, as absolute paths. */
export function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

/** Site path (always starting with '/') of a file inside dist. */
export function filePathToUrlPath(dist, file) {
  const rel = relative(dist, file).split(sep).join('/');
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'index.html'.length)}`;
  return `/${rel}`;
}

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', '#39': "'", '#x27': "'" };

function decodeEntities(value) {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, name) => {
    const key = name.toLowerCase();
    if (key in ENTITIES) return ENTITIES[key];
    if (key.startsWith('#x')) return String.fromCodePoint(parseInt(key.slice(2), 16));
    if (key.startsWith('#')) return String.fromCodePoint(parseInt(key.slice(1), 10));
    return match;
  });
}

/** Parse the attributes of one start tag (`<a href="x" class=y>`). */
export function parseAttributes(tag) {
  const attrs = {};
  const body = tag.replace(/^<[^\s>/]+/, '').replace(/\/?>$/, '');
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match;
  while ((match = pattern.exec(body))) {
    const name = match[1].toLowerCase();
    const raw = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = decodeEntities(raw);
  }
  return attrs;
}

/**
 * Remove regions whose text is not markup a browser follows: inline scripts
 * (JSON-LD is returned separately), styles, comments and <template>.
 */
function stripNonMarkup(html) {
  const jsonLd = [];
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (_whole, attrs, body) => {
      if (/type\s*=\s*["']?application\/ld\+json/i.test(attrs)) jsonLd.push(body);
      // Keep the start tag so `src` is still extracted.
      return `<script${attrs}></script>`;
    })
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  return { cleaned, jsonLd };
}

/** All start tags as `{ name, attrs }`. */
export function startTags(html) {
  const { cleaned } = stripNonMarkup(html);
  const tags = [];
  // Quoted attribute values are consumed whole: they may legally contain raw
  // `<` and `>` (Expressive Code's copy button stores the code in data-code),
  // and markup-looking text inside a value is not a tag.
  const pattern =
    /<([a-z][a-z0-9:-]*)(?:\s+[^\s=>/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>/gi;
  let match;
  while ((match = pattern.exec(cleaned))) {
    tags.push({ name: match[1].toLowerCase(), attrs: parseAttributes(match[0]) });
  }
  return tags;
}

function looksLikeUrl(value) {
  return /^(https?:)?\/\//i.test(value) || value.startsWith('/');
}

/** Collect string values of the listed keys anywhere in a JSON value. */
function jsonUrls(value, keys, out) {
  if (Array.isArray(value)) {
    for (const item of value) jsonUrls(item, keys, out);
  } else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (typeof child === 'string' && keys.has(key)) out.push({ attr: key, value: child });
      else jsonUrls(child, keys, out);
    }
  }
  return out;
}

const FEED_KEYS = new Set([
  'url',
  'id',
  'image',
  'banner_image',
  'home_page_url',
  'feed_url',
  'external_url',
  'icon',
  'favicon',
  'avatar',
]);
const JSON_LD_KEYS = new Set(['@id', 'url', 'item', 'image', 'logo', 'mainEntityOfPage']);

/** URL-valued references in an HTML document. */
export function htmlReferences(html) {
  const refs = [];
  const { jsonLd } = stripNonMarkup(html);
  for (const { name, attrs } of startTags(html)) {
    for (const attr of ['href', 'src', 'poster', 'action']) {
      if (attrs[attr] === undefined) continue;
      // An empty form action posts to the current page; not a link.
      if (attr === 'action' && attrs[attr] === '') continue;
      refs.push({ tag: name, attr, value: attrs[attr] });
    }
    for (const attr of ['srcset', 'imagesrcset']) {
      if (!attrs[attr]) continue;
      for (const candidate of attrs[attr].split(',')) {
        const url = candidate.trim().split(/\s+/)[0];
        if (url) refs.push({ tag: name, attr, value: url });
      }
    }
    if (name === 'meta' && attrs.content) {
      const key = attrs.property ?? attrs.name ?? '';
      if (/^(og|twitter):/.test(key) && looksLikeUrl(attrs.content)) {
        refs.push({ tag: name, attr: `content[${key}]`, value: attrs.content });
      }
    }
  }
  for (const block of jsonLd) {
    let data;
    try {
      data = JSON.parse(block);
    } catch {
      refs.push({ tag: 'script', attr: 'ld+json', value: '', error: 'invalid JSON-LD' });
      continue;
    }
    for (const ref of jsonUrls(data, JSON_LD_KEYS, [])) {
      if (looksLikeUrl(ref.value)) refs.push({ tag: 'ld+json', ...ref });
    }
  }
  return refs;
}

/** URL-valued references in an RSS / Atom / sitemap document. */
export function xmlReferences(xml) {
  const refs = [];
  for (const element of ['link', 'loc', 'guid', 'url', 'comments']) {
    const pattern = new RegExp(`<${element}(\\s[^>]*)?>([^<]+)</${element}>`, 'g');
    let match;
    while ((match = pattern.exec(xml))) {
      const value = decodeEntities(match[2].trim());
      if (element === 'guid' && /isPermaLink\s*=\s*"false"/.test(match[1] ?? '')) continue;
      if (looksLikeUrl(value)) refs.push({ tag: element, attr: 'text', value });
    }
  }
  const attrPattern = /<[a-z][\w:.-]*\b[^>]*\s(href|url)\s*=\s*"([^"]*)"[^>]*>/gi;
  let match;
  while ((match = attrPattern.exec(xml))) {
    const value = decodeEntities(match[2]);
    if (looksLikeUrl(value)) refs.push({ tag: 'xml', attr: match[1], value });
  }
  return refs;
}

/** URL-valued references in a JSON Feed. */
export function jsonFeedReferences(text) {
  return jsonUrls(JSON.parse(text), FEED_KEYS, []).filter((ref) => looksLikeUrl(ref.value));
}

/** Ids (and legacy `name` anchors) declared in an HTML document. */
export function htmlIds(html) {
  const ids = [];
  for (const { name, attrs } of startTags(html)) {
    if (attrs.id !== undefined) ids.push(attrs.id);
    else if (name === 'a' && attrs.name) ids.push(attrs.name);
  }
  return ids;
}

/**
 * Map a site path (already stripped of the base) to a file in dist, using the
 * lookup order of static hosts: exact file, `x/index.html`, then `x.html`.
 */
export function resolveFile(dist, sitePath) {
  let decoded;
  try {
    decoded = decodeURIComponent(sitePath);
  } catch {
    return null;
  }
  const rel = decoded.replace(/^\/+/, '');
  const candidates = [];
  if (rel === '' || rel.endsWith('/')) candidates.push(join(dist, rel, 'index.html'));
  else candidates.push(join(dist, rel), join(dist, rel, 'index.html'), join(dist, `${rel}.html`));
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const SKIP_SCHEMES = /^(data|mailto|tel|javascript|blob):/i;

/**
 * Crawl a dist folder.
 *
 * @param {{ dist: string, base: string, site: string, skipDirs?: string[] }} options
 *   `base` is the deploy base path ('/' or '/repo'); `site` is the SITE_URL
 *   origin the build used. Absolute URLs on that origin are internal.
 * @returns {{ problems: Array<{ kind: string, url: string, from: string }>, checked: number, files: number }}
 */
export function crawlDist({ dist, base, site, skipDirs = ['pagefind', '_astro'] }) {
  const basePath = normalizeBase(base);
  const origin = new URL(site).origin;
  const problems = [];
  const idCache = new Map();
  let checked = 0;

  const files = walk(dist).filter((file) => {
    const rel = relative(dist, file).split(sep);
    return !skipDirs.includes(rel[0]) && /\.(html|xml|json)$/.test(file);
  });

  const idsOf = (file) => {
    if (!idCache.has(file)) idCache.set(file, new Set(htmlIds(readFileSync(file, 'utf8'))));
    return idCache.get(file);
  };

  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const pagePath = `${basePath}${filePathToUrlPath(dist, file)}`;
    const pageUrl = new URL(pagePath, origin);
    const from = filePathToUrlPath(dist, file);
    let refs;
    try {
      if (file.endsWith('.html')) refs = htmlReferences(text);
      else if (file.endsWith('.xml')) refs = xmlReferences(text);
      else refs = jsonFeedReferences(text);
    } catch (error) {
      problems.push({ kind: 'unparseable', url: String(error.message), from });
      continue;
    }

    if (file.endsWith('.html')) {
      const seen = new Map();
      for (const id of htmlIds(text)) seen.set(id, (seen.get(id) ?? 0) + 1);
      for (const [id, count] of seen) {
        if (count > 1) problems.push({ kind: `duplicate-id x${count}`, url: `#${id}`, from });
      }
    }

    for (const ref of refs) {
      if (ref.error) {
        problems.push({ kind: ref.error, url: '', from });
        continue;
      }
      const value = ref.value.trim();
      if (!value || SKIP_SCHEMES.test(value) || value.startsWith('//')) continue;
      let url;
      try {
        url = new URL(value, pageUrl);
      } catch {
        problems.push({ kind: 'invalid-url', url: value, from });
        continue;
      }
      if (url.origin !== origin) continue; // external
      checked += 1;

      const path = url.pathname;
      if (basePath && path !== basePath && !path.startsWith(`${basePath}/`)) {
        problems.push({ kind: 'outside-base', url: value, from });
        continue;
      }
      const target = resolveFile(dist, path.slice(basePath.length) || '/');
      if (!target) {
        problems.push({ kind: '404', url: value, from });
        continue;
      }
      // JSON-LD `@id`s like `/#website` are identifiers, not anchors: only
      // navigable links must point at a real element.
      if (ref.attr === 'href' && url.hash.length > 1 && target.endsWith('.html')) {
        let fragment;
        try {
          fragment = decodeURIComponent(url.hash.slice(1));
        } catch {
          fragment = url.hash.slice(1);
        }
        if (!idsOf(target).has(fragment)) {
          problems.push({ kind: 'missing-fragment', url: value, from });
        }
      }
    }
  }

  return { problems, checked, files: files.length };
}

/** Human-readable, bounded summary of crawl problems. */
export function formatProblems(problems, limit = 60) {
  const lines = problems
    .slice(0, limit)
    .map((p) => `  ${p.kind.padEnd(18)} ${p.url}  (in ${p.from})`);
  if (problems.length > limit) lines.push(`  … and ${problems.length - limit} more`);
  return lines.join('\n');
}

/** Width and height of a PNG, read from its IHDR chunk (PNG spec §11.2.2). */
export function pngSize(buffer) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buffer.length < 24 || signature.some((byte, index) => buffer[index] !== byte)) return null;
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

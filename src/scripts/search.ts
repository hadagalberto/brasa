/**
 * Search island — Pagefind's static index behind a custom dialog.
 *
 * The index is fetched on the first query, so the initial page never pays
 * for it. The dialog is native (<dialog>.showModal()), which provides the
 * focus trap; this module adds shortcuts, debounced queries, live status and
 * arrow-key navigation through the results.
 */

interface PagefindSubResult {
  title?: string;
  url: string;
  anchor?: { element?: string; id?: string; text?: string };
  excerpt?: string;
}

interface PagefindData {
  url: string;
  excerpt: string;
  title?: string;
  meta?: Record<string, string>;
  /** Pagefind's heading-anchored results for this page, when available. */
  sub_results?: PagefindSubResult[];
}

interface PagefindResult {
  id: string;
  data: () => Promise<PagefindData>;
}

interface PagefindApi {
  search: (
    query: string,
    options?: { filters?: Record<string, string[]> },
  ) => Promise<{ results: PagefindResult[] }>;
}

import { withBase } from '../lib/with-base';

const MAX_RESULTS = 8;
const DEBOUNCE_MS = 140;
const MAX_EXCERPT_LENGTH = 4096;

interface SearchStrings {
  intro: string;
  introTitle: string;
  introHint: string;
  noResults: string;
  noResultsHint: string;
  browseDocs: string;
  searching: string;
  noMatches: string;
  matchOne: string;
  matchMany: string;
  unavailable: string;
  unavailableTitle: string;
  unavailableHint: string;
  navigate: string;
  open: string;
  close: string;
  powered: string;
  docsHref: string;
  suggestions: { label: string; href: string }[];
  siteName: string;
  homeLabel: string;
  pageLabel: string;
  sectionLabel: string;
  lang: string;
}

function S(): SearchStrings {
  const raw = getDialog()?.dataset.searchStrings;
  const fallback: SearchStrings = {
    intro: 'Start typing to search the whole site.',
    introTitle: 'Find a guide, a component or a field in the config.',
    introHint: 'Try a topic — or jump straight to a popular page.',
    noResults: 'Nothing matched “«q»”.',
    noResultsHint: 'Try a shorter term, or browse the documentation.',
    browseDocs: 'Browse all docs',
    searching: 'Searching for “«q»”…',
    noMatches: 'No results for “«q»”',
    matchOne: '1 result for “«q»”',
    matchMany: '«n» results for “«q»”',
    unavailable: 'Search index unavailable',
    unavailableTitle: 'Search is built with the site.',
    unavailableHint: 'Run npm run build to generate the Pagefind index.',
    navigate: 'navigate',
    open: 'open',
    close: 'close',
    powered: 'Powered by Pagefind',
    docsHref: '',
    suggestions: [],
    siteName: 'Brasa',
    homeLabel: 'Home',
    pageLabel: 'Page',
    sectionLabel: 'Section',
    lang: 'en',
  };
  if (!raw) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<SearchStrings>) };
  } catch {
    return fallback;
  }
}

const fill = (template: string, query: string): string => template.replaceAll('«q»', () => query);

let indexPromise: Promise<PagefindApi> | null = null;
let debounce: number | undefined;
let requestId = 0;
let searchOpener: HTMLElement | null = null;

function getDialog(): HTMLDialogElement | null {
  return document.querySelector<HTMLDialogElement>('[data-search-dialog]');
}

function getInput(): HTMLInputElement | null {
  return document.querySelector<HTMLInputElement>('[data-search-input]');
}

function getResults(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-search-results]');
}

function getStatus(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-search-status]');
}

/** One joiner for every URL this island produces (result links, chips, index). */
function searchUrl(url: string): string {
  return withBase(url, getDialog()?.dataset.searchBase ?? undefined);
}

/** Only published pages under this site's base are valid result destinations. */
function resultHref(value: string): string | undefined {
  try {
    const href = searchUrl(value);
    const url = new URL(href, location.href);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== location.origin) return;
    const base = searchUrl('');
    if (url.pathname === base.slice(0, -1) || url.pathname.startsWith(base)) return href;
  } catch {
    // Ignore a malformed result without dropping other matches.
  }
}

function loadIndex(): Promise<PagefindApi> {
  if (!indexPromise) {
    // The file is emitted into dist at build time, not bundled by Vite.
    const moduleUrl = searchUrl('pagefind/pagefind.js');
    indexPromise = import(/* @vite-ignore */ moduleUrl).then(
      (module) => (module.default ?? module) as PagefindApi,
    );
  }
  return indexPromise;
}

function setStatus(text: string): void {
  const element = getStatus();
  if (element) element.textContent = text;
}

function clearCursor(): void {
  getResults()
    ?.querySelectorAll<HTMLElement>('[data-cursor]')
    .forEach((element) => element.removeAttribute('data-cursor'));
}

/** Title without the site suffix; docs/blog pages carry one in <title>. */
function cleanTitle(value: string | undefined, url: string, s: SearchStrings): string {
  const suffix = ` · ${s.siteName}`;
  if (value) return value.endsWith(suffix) ? value.slice(0, -suffix.length).trim() : value.trim();
  const fromPath = url.split('/').filter(Boolean).pop() ?? s.pageLabel;
  return fromPath.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function pathLabel(url: string, s: SearchStrings): string {
  try {
    const path = new URL(url, window.location.origin).pathname.replace(/\/$/, '');
    return path === '' ? s.homeLabel : path.replace(/^\//, '');
  } catch {
    return s.pageLabel;
  }
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showIntro(): void {
  const container = getResults();
  if (!container) return;
  container.replaceChildren();
  const s = S();
  setStatus(s.intro);

  const empty = element('div', 'search-empty');
  empty.append(element('p', undefined, s.introTitle), element('span', undefined, s.introHint));
  const chips = element('div', 'search-suggestions');
  for (const suggestion of s.suggestions) {
    const chip = element('a', 'search-chip', suggestion.label);
    chip.href = suggestion.href;
    chips.append(chip);
  }
  if (chips.childElementCount) empty.append(chips);
  container.append(empty);
}

function showNoResults(query: string): void {
  const container = getResults();
  if (!container) return;
  container.replaceChildren();
  const s = S();
  const empty = element('div', 'search-empty');
  empty.append(
    element('p', undefined, fill(s.noResults, query)),
    element('span', undefined, s.noResultsHint),
  );
  if (s.docsHref) {
    const chips = element('div', 'search-suggestions');
    const docs = element('a', 'search-chip', s.browseDocs);
    docs.href = s.docsHref;
    chips.append(docs);
    empty.append(chips);
  }
  container.append(empty);
}

function render(data: PagefindData[], s: SearchStrings): number {
  const container = getResults();
  if (!container) return 0;
  container.replaceChildren();

  const template = document.createElement('template');
  let count = 0;
  for (const item of data) {
    const href = resultHref(item.url);
    if (!href) continue;
    const group = element('div', 'search-result-group');
    const link = element('a', 'search-result');
    link.href = href;
    link.setAttribute('data-search-result', '');

    const top = element('span', 'search-result-top');
    top.append(
      element(
        'span',
        'search-result-title',
        cleanTitle(item.title ?? item.meta?.title, item.url, s),
      ),
      element('span', 'search-result-path', pathLabel(item.url, s)),
    );
    const excerpt = element('span', 'search-result-excerpt');
    // Parse inertly to decode escaped text, then copy only text and fresh,
    // attribute-free highlights into the live document.
    template.innerHTML = item.excerpt.slice(0, MAX_EXCERPT_LENGTH);
    for (const node of template.content.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) excerpt.append(node.textContent ?? '');
      else if (node instanceof HTMLElement && node.localName === 'mark') {
        excerpt.append(element('mark', undefined, node.textContent ?? ''));
      }
    }
    link.append(top, excerpt);
    group.append(link);

    // Section-anchored sub-results let a reader jump straight to the heading
    // that matched, instead of landing at the top of a long manual page.
    const row = element('div', 'search-result-sections');
    for (const sub of item.sub_results ?? []) {
      if (!sub.anchor?.id || !sub.url.includes('#')) continue;
      const sectionHref = resultHref(sub.url);
      if (!sectionHref) continue;
      const anchor = element(
        'a',
        'search-result-section',
        sub.title ?? sub.anchor.text ?? s.sectionLabel,
      );
      anchor.href = sectionHref;
      row.append(anchor);
      if (row.childElementCount === 3) break;
    }
    if (row.childElementCount) group.append(row);

    container.append(group);
    count += 1;
  }
  return count;
}

async function runSearch(query: string, id: number): Promise<void> {
  if (query.trim().length < 2) {
    showIntro();
    return;
  }
  const s = S();
  setStatus(fill(s.searching, query));
  try {
    const pagefind = await loadIndex();
    const found = await pagefind.search(query, { filters: { lang: [s.lang] } });
    if (id !== requestId || !getDialog()?.open) return;

    const data = await Promise.all(
      found.results.slice(0, MAX_RESULTS).map((result) => result.data()),
    );
    if (id !== requestId || !getDialog()?.open) return;

    const count = render(data, s);
    if (count === 0) {
      setStatus(fill(s.noMatches, query));
      showNoResults(query);
      return;
    }
    setStatus(fill(count === 1 ? s.matchOne : s.matchMany.replace('«n»', String(count)), query));
  } catch {
    if (id !== requestId) return;
    setStatus(s.unavailable);
    const container = getResults();
    if (container) {
      container.replaceChildren();
      const empty = element('div', 'search-empty');
      empty.append(
        element('p', undefined, s.unavailableTitle),
        element('span', undefined, s.unavailableHint),
      );
      container.append(empty);
    }
  }
}

function openSearch(trigger?: HTMLElement): void {
  const element = getDialog();
  if (!element || element.open) return;
  searchOpener = trigger ?? null;
  if (trigger?.closest('[data-menu]')) {
    searchOpener = document.querySelector<HTMLElement>('[data-menu-toggle]');
    searchOpener?.click();
  }
  element.showModal();
  document.querySelectorAll<HTMLElement>('[data-search-open]').forEach((button) => {
    button.setAttribute('aria-expanded', 'true');
  });
  const field = getInput();
  if (field) {
    field.value = '';
    field.focus();
  }
  showIntro();
}

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;

  const trigger = target.closest<HTMLElement>('[data-search-open]');
  if (trigger) {
    openSearch(trigger);
    return;
  }
  if (target.closest('[data-search-close]')) {
    getDialog()?.close();
    return;
  }
  const element = getDialog();
  if (!element?.open) return;
  // Clicking a result closes the dialog; the link handles navigation.
  if (target.closest('[data-search-result], .search-result-section, .search-chip')) element.close();
  else if (target === element) element.close();
});

document.addEventListener('input', (event) => {
  if (!(event.target instanceof HTMLInputElement) || !event.target.matches('[data-search-input]')) {
    return;
  }
  window.clearTimeout(debounce);
  const query = event.target.value.slice(0, event.target.maxLength);
  const id = ++requestId;
  clearCursor();
  debounce = window.setTimeout(() => {
    void runSearch(query, id);
  }, DEBOUNCE_MS);
});

document.addEventListener('keydown', (event) => {
  const target = event.target instanceof HTMLElement ? event.target : null;
  const editable =
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target?.isContentEditable === true;

  // Shortcuts work everywhere except while typing (except Ctrl/⌘+K).
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openSearch(target ?? undefined);
    return;
  }
  if (event.key === '/' && !editable && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    openSearch(target ?? undefined);
    return;
  }

  const element = getDialog();
  if (!element?.open) return;

  if (event.key === 'Escape') {
    element.close();
    return;
  }

  const links = [
    // Arrow keys keep their page-to-page order. Tab reaches section links.
    ...element.querySelectorAll<HTMLAnchorElement>('[data-search-result], .search-chip'),
  ];
  const active = document.activeElement;

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    if (links.length === 0) return;
    event.preventDefault();
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const current = links.indexOf(active as HTMLAnchorElement);
    const next =
      current === -1
        ? direction === 1
          ? 0
          : links.length - 1
        : (current + direction + links.length) % links.length;
    links[next]?.focus();
    for (const link of links) link.removeAttribute('data-cursor');
    links[next]?.setAttribute('data-cursor', '');
    return;
  }

  if (event.key === 'Enter' && (active === getInput() || active === element)) {
    const first = links[0];
    if (first) {
      event.preventDefault();
      first.click();
    }
    return;
  }

  // Native showModal() already traps Tab; this keeps the cycle explicit and
  // predictable when focus comes from a browser extension or the address bar.
  if (event.key === 'Tab') {
    const focusables = [
      getInput(),
      ...element.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled])',
      ),
    ].filter((node): node is HTMLElement => node instanceof HTMLElement);
    const unique = [...new Set(focusables)];
    if (unique.length === 0) return;
    const first = unique[0];
    const last = unique[unique.length - 1];
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    } else if (active === element || active === document.body) {
      event.preventDefault();
      first?.focus();
    }
  }
});

document.addEventListener(
  'close',
  (event) => {
    if (
      !(event.target instanceof HTMLDialogElement) ||
      !event.target.matches('[data-search-dialog]')
    ) {
      return;
    }
    window.clearTimeout(debounce);
    requestId += 1;
    document.querySelectorAll<HTMLElement>('[data-search-open]').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
    });
    if (searchOpener?.isConnected) searchOpener.focus();
    searchOpener = null;
  },
  true,
);

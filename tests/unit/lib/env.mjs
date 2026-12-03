/**
 * Inputs for the dist tests: the SAME values the build received.
 *
 * - DIST_DIR         folder to crawl (default `dist`)
 * - PAGES_BASE_PATH  deploy base path (default `/`), as read by brasa.config.ts
 * - SITE_URL         site origin (default `https://example.com`, the
 *                    documented fallback astro.config.ts uses when no SITE_URL
 *                    or deploy-provider variable is set)
 */
import { resolve } from 'node:path';

export const DIST = resolve(process.env.DIST_DIR || 'dist');
export const BASE = process.env.PAGES_BASE_PATH || '/';
export const SITE = process.env.SITE_URL || 'https://example.com';

import { defineConfig } from '@playwright/test';

import base from './playwright.config';

// `npm run screenshots`: regenerates the README images in .github/assets/.
// Not part of `npm test`, so the test suite never rewrites tracked files.
export default defineConfig({
  ...base,
  testMatch: ['screenshots/**/*.spec.ts'],
  retries: 0,
  reporter: [['list']],
});

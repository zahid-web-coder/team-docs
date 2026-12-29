import { defineConfig } from '@playwright/test';

// Uses the installed Google Chrome. Set BASE_URL to test a deployed copy instead of a local one.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 12_000 },
  workers: 1,
  use: { baseURL: process.env.BASE_URL || 'http://localhost:3000', channel: 'chrome', screenshot: 'only-on-failure' },
  webServer: process.env.BASE_URL ? undefined : { command: 'npm run dev', url: 'http://localhost:3000/login', reuseExistingServer: true },
});

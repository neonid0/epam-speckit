import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4317', viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, channel: 'chrome', headless: false },
  webServer: { command: 'npm run dev', url: 'http://localhost:4317', reuseExistingServer: true },
});

import { defineConfig, devices } from '@playwright/test';
// Starting several bundled headless shells at once froze all loopback traffic for 10 to 30 s on a Windows machine with
// Avast and McAfee (a bare Node server froze too). The installed Edge does not trigger it. CI uses bundled Chromium.
const channel = process.platform === 'win32' && !process.env.CI ? 'msedge' : undefined;
const phone = { ...devices['Pixel 7'], viewport: { width: 360, height: 780 }, extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.1' } };
const desktop = { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.2' } };
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: 3, forbidOnly: !!process.env.CI, reporter: 'list',
  use: { baseURL: 'http://localhost:3100', trace: 'retain-on-failure', locale: 'sq-AL', channel },
  // Search counts every item on sale, so it runs before the tests that add and sell items. Each screen size counts as its own visitor for the rate limits.
  projects: [
    { name: 'search-phone', testMatch: 'search.spec.ts', use: phone }, { name: 'search-desktop', testMatch: 'search.spec.ts', use: desktop },
    { name: 'phone', testIgnore: 'search.spec.ts', dependencies: ['search-phone', 'search-desktop'], use: phone }, { name: 'desktop', testIgnore: 'search.spec.ts', dependencies: ['search-phone', 'search-desktop'], use: desktop }
  ],
  webServer: { command: 'pnpm start:test', url: 'http://localhost:3100/api/health', reuseExistingServer: false, timeout: 90_000 }
});

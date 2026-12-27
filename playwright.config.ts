import { defineConfig, devices } from '@playwright/test';
// Starting several bundled headless shells at once froze all loopback traffic for 10 to 30 s on a Windows machine with
// Avast and McAfee (a bare Node server froze too). The installed Edge does not trigger it. CI uses bundled Chromium.
const channel = process.platform === 'win32' && !process.env.CI ? 'msedge' : undefined;
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: 3, forbidOnly: !!process.env.CI, reporter: 'list',
  use: { baseURL: 'http://localhost:3100', trace: 'retain-on-failure', locale: 'sq-AL', channel },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 780 } } }, { name: 'desktop', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } } }],
  webServer: { command: 'pnpm start:test', url: 'http://localhost:3100/api/health', reuseExistingServer: false, timeout: 90_000 }
});

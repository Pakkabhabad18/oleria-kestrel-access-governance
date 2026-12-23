import { defineConfig, devices } from '@playwright/test';

// Uses a locally installed Chrome when CHROME_PATH is set (as in the build container); otherwise Playwright's bundled Chromium.
const executablePath = process.env.CHROME_PATH || undefined;

// Remote mode: set BASE_URL (for example the Vercel URL) to run the same suite against a deployed copy.
// No local preview server is started in that case. Each test starts in a fresh browser context, so demo state
// (kept in the browser's localStorage) never leaks between tests or into the deployment.
const remote = process.env.BASE_URL?.replace(/\/$/, '');
const baseURL = remote || 'http://localhost:4173';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 3,
  retries: remote ? 1 : 0,
  reporter: [['list']],
  use: { baseURL, trace: 'off', launchOptions: { executablePath } },
  webServer: remote ? undefined : { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 60_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
});

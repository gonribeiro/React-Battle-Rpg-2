import { defineConfig } from '@playwright/test';

// Uses the Chrome installed on the machine (set CHROME_PATH to override).
// Runs its own dev server on port 5181 so it doesn't clash with `npm run dev` (5180).
// The ranking API points to a fake address that the tests intercept (no real server or Google account is used).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5181/',
    viewport: { width: 960, height: 672 },
    launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' },
  },
  webServer: {
    command: 'VITE_RANKING_API=http://ranking.test VITE_GOOGLE_CLIENT_ID=e2e-client npx vite --port 5181 --strictPort',
    url: 'http://localhost:5181/',
    reuseExistingServer: false,
  },
});

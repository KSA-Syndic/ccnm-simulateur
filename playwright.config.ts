import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:5173',
    headless: true,
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
      testIgnore: /visual\//,
    },
    {
      // Filet visuel du refacto : `npm run e2e:visual` (baselines locales).
      name: 'visual',
      use: { browserName: 'chromium' },
      testMatch: /visual\/.*\.spec\.ts/,
    },
  ],
  webServer: {
    command: 'npx vite --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: process.env.CI !== 'true',
    timeout: 120_000,
  },
});

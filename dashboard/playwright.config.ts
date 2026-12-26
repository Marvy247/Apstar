import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3200'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  timeout: 30_000,
  expect: { timeout: 7_500 },
  reporter: [['list']],
  use: {
    baseURL,
    // Local runs reuse installed Google Chrome; CI installs Playwright Chromium.
    channel: process.env.PLAYWRIGHT_BASE_URL || process.env.CI ? undefined : 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'pnpm exec next start -p 3200',
        url: baseURL,
        reuseExistingServer: true,
        timeout: 60_000,
        env: { DATABASE_URL: '', CRON_SECRET: '' },
      },
})

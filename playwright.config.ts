import { defineConfig, devices } from '@playwright/test';
import { helptabEnv } from './src/helptab/config/env.config.js';

const isCI = !!process.env.CI;

export default defineConfig({
  globalSetup: './src/helptab/support/global-setup.ts',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: isCI,
  retries: 0, // no blanket retries — flaky tests are fixed at the root cause
  outputDir: 'test-results/artifacts',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report/helptab', open: 'never' }],
    ['json', { outputFile: 'test-results/helptab-results.json' }],
    ['junit', { outputFile: 'test-results/helptab-junit.xml' }],
  ],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    // 120 s: real OTP logins queue behind the backend's 3/min send-otp throttle (see support/test-auth.ts)
    { name: 'helptab-api', testDir: './tests/api', timeout: 120_000, use: { baseURL: helptabEnv.apiUrl }, fullyParallel: false },
    {
      name: 'helptab-customer-android',
      testDir: './tests/customer',
      timeout: 240_000,
      // One emulator → one Appium session at a time. Scale out with more devices/UDIDs.
      fullyParallel: false,
    },
    { name: 'helptab-e2e', testDir: './tests/e2e', timeout: 300_000, use: { ...devices['Desktop Chrome'], baseURL: helptabEnv.adminUrl } },
  ],
  workers: Number(process.env.WORKERS ?? 1),
});

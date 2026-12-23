import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  timeout: 20_000,
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'] } },
    // iPhone size and touch. Real Safari still needs checking by hand.
    { name: 'phone', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
});

import { defineConfig } from '@playwright/test';
import { defineBddProject } from 'playwright-bdd';

function suite(name: 'api' | 'ui') {
  return defineBddProject({
    name,
    features: `tests/${name}/features/**/*.feature`,
    steps: [`tests/${name}/fixtures/test.ts`, `tests/${name}/step-definitions/**/*.ts`],
    outputDir: `.features-gen/${name}`,
  });
}

export default defineConfig({
  workers: 1,
  timeout: 210_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['allure-playwright', { resultsDir: 'allure-results' }]],
  projects: [
    { ...suite('api'), use: { baseURL: process.env.API_BASE_URL || 'https://automationexercise.com' } },
    {
      ...suite('ui'),
      use: {
        baseURL: process.env.BOOKING_BASE_URL || 'https://www.booking.com',
        locale: process.env.BOOKING_LOCALE || 'en-GB',
        channel: process.env.BROWSER_CHANNEL || 'chrome',
        headless: !process.env.DISPLAY || process.env.HEADLESS === 'true',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
        actionTimeout: 20_000,
      },
    },
  ],
});

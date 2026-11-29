import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/playwright',
  reporter: [
    ['list'],
    ['json', { outputFile: './test-results/playwright-report.json' }],
  ],
  timeout: 60_000,
  use: {
    actionTimeout: 15_000,
  },
});

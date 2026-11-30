const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.js',
  outputDir: './tests/e2e/artifacts/results',
  timeout: 120_000, // Allow the first Metro bundle to compile.
  expect: { timeout: 20_000 },
  globalTimeout: 2_400_000,
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'tests/e2e/artifacts/html', open: 'never' }],
    ['json', { outputFile: 'tests/e2e/artifacts/report.json' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:8105',
    viewport: { width: 390, height: 844 },
    screenshot: 'on',
    trace: 'retain-on-failure',
    actionTimeout: 20_000,
    navigationTimeout: 120_000,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium', channel: 'chromium' } }],
  webServer: {
    command: 'npm run web:e2e',
    url: 'http://127.0.0.1:8105',
    timeout: 180_000,
    reuseExistingServer: false, // Never silently test a different project on this port.
    env: { CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_PUBLIC_E2E: '1' },
    stdout: 'pipe',
    stderr: 'pipe',
  },
});

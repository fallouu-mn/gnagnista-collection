import { defineConfig } from '@playwright/test';

/**
 * Tests de l'espace vendeuse : npx playwright test -c apps/web/src/admin/e2e
 * CAPTURES=1 garde une image de chaque écran dans captures/admin.
 */
const PORT = 5186;
const telephone = { hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: '.',
  outputDir: '../../../../../test-results/admin',
  workers: 3,
  timeout: 25_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, locale: 'fr-FR', actionTimeout: 8000, trace: 'retain-on-failure' },
  projects: [
    { name: '390', use: { viewport: { width: 390, height: 844 }, ...telephone } },
    { name: '820', use: { viewport: { width: 820, height: 1180 }, ...telephone } },
  ],
  webServer: {
    command: `npm run dev -w @gnagnista/web -- --port ${PORT}`,
    cwd: '../../../../..',
    url: `http://localhost:${PORT}`,
    env: { VITE_MOCK: '1' },
    reuseExistingServer: !process.env.CI,
  },
});

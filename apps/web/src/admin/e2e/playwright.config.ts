import { defineConfig } from '@playwright/test';

/**
 * Tests de l'espace vendeuse. « npm run e2e » les lance avec les autres.
 * Seuls : npx playwright test -c apps/web/src/admin/e2e
 * CAPTURES=1 garde une image de chaque écran dans captures/admin.
 * ADMIN_URL=http://… essaie un site déjà lancé, par exemple le site construit : c'est plus rapide.
 */
const PORT = 5186;
const ailleurs = process.env.ADMIN_URL;
const telephone = { hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: '.',
  outputDir: '../../../../../test-results/admin',
  // Deux navigateurs à la fois au plus : le PC de travail a 8 Go de mémoire.
  workers: 2,
  // Large : le premier chargement du serveur de développement est lent.
  timeout: 45_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: ailleurs ?? `http://localhost:${PORT}`, locale: 'fr-FR', actionTimeout: 10_000, screenshot: 'only-on-failure' },
  projects: [
    { name: '390', use: { viewport: { width: 390, height: 844 }, ...telephone } },
    { name: '820', use: { viewport: { width: 820, height: 1180 }, ...telephone } },
    { name: '1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: ailleurs ? undefined : {
    command: `npm run dev -w @gnagnista/web -- --port ${PORT}`,
    cwd: '../../../../..',
    url: `http://localhost:${PORT}`,
    env: { VITE_MOCK: '1' },
    reuseExistingServer: !process.env.CI,
  },
});

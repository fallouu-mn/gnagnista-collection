import { defineConfig } from '@playwright/test';

const PORT = 5174;

/** Tests du site avec les données d'exemple, sans serveur ni base. */
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  // Deux navigateurs à la fois au plus : le PC de travail a 8 Go de mémoire.
  workers: 2,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, locale: 'fr-FR', trace: 'retain-on-failure' },
  projects: [
    { name: 'telephone', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: 'ordinateur', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `npm run dev -w @gnagnista/web -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { VITE_MOCK: '1' },
    reuseExistingServer: false,
  },
});

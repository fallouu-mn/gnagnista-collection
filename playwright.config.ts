import { defineConfig } from '@playwright/test';
import boutique from './apps/web/src/shop/e2e/playwright.config';

const PORT = 5174;
const PORT_BOUTIQUE = 5175;
/** Hors de test-results, que Playwright vide au départ. */
const SITE = '../../node_modules/.cache/site-essai';
const exemple = { VITE_MOCK: '1' };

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
    // Les tests de la boutique, à ses trois tailles et avec ses délais, sur le site construit.
    ...boutique.projects!.map((p) => ({
      ...p, name: `boutique ${p.name}`, testDir: 'apps/web/src/shop/e2e', timeout: boutique.timeout,
      use: { ...p.use, baseURL: `http://localhost:${PORT_BOUTIQUE}`, actionTimeout: boutique.use!.actionTimeout, trace: boutique.use!.trace },
    })),
  ],
  webServer: [
    {
      command: `npm run dev -w @gnagnista/web -- --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      env: exemple,
      reuseExistingServer: false,
    },
    {
      command: `npm run build -w @gnagnista/web -- --outDir ${SITE} --emptyOutDir && npm exec -w @gnagnista/web -- vite preview --outDir ${SITE} --port ${PORT_BOUTIQUE} --strictPort`,
      url: `http://localhost:${PORT_BOUTIQUE}`,
      env: exemple,
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
});

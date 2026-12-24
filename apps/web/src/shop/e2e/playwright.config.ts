import { defineConfig } from '@playwright/test';

/**
 * Tests de la boutique : npx playwright test -c apps/web/src/shop/e2e
 * BOUTIQUE_URL=http://… essaie un site déjà lancé, par exemple le site construit.
 */
const PORT = 5184;
const ailleurs = process.env.BOUTIQUE_URL;
const telephone = { hasTouch: true, isMobile: true };

export default defineConfig({
  testDir: '.',
  outputDir: '../../../../../test-results/boutique',
  // L'accueil joue des vidéos, dessinées ici sans carte graphique : à trois en parallèle, les pages se ralentissent entre elles.
  workers: 2,
  timeout: 25_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: ailleurs ?? `http://localhost:${PORT}`, locale: 'fr-FR', actionTimeout: 8000,
    // Sans images : les enregistrer redessine la page en continu et fige l'accueil sur un PC modeste.
    trace: { mode: 'retain-on-failure', screenshots: false },
  },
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
    // En local, un serveur déjà lancé sur ce port est réutilisé : les tests démarrent tout de suite.
    reuseExistingServer: !process.env.CI,
  },
});

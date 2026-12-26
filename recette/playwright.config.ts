import { defineConfig } from '@playwright/test';
import { NAVIGATEUR } from './acces';

/**
 * La section Recette du cahier des charges, avec le vrai serveur et le site construit : npm run recette
 * La base est un PostgreSQL privé et neuf, jamais Neon. Cloudinary, WhatsApp et Wave sont remplacés par de fausses réponses.
 */
export const PORT = 5190;

export default defineConfig({
  testDir: '.',
  outputDir: '../test-results/recette',
  // Deux navigateurs à la fois au plus : le PC de travail a 8 Go de mémoire.
  workers: 2,
  timeout: 45_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`, locale: 'fr-FR', actionTimeout: 10_000, screenshot: 'only-on-failure',
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    // Pour tout le navigateur : l'envoi fait au départ d'une page perd l'identité simulée par Playwright.
    launchOptions: { args: [`--user-agent=${NAVIGATEUR}`] },
  },
  // Ces essais changent les réglages de tout le site et mesurent des délais : après les autres, et un seul à la fois.
  // À deux, chacun ferait bouger le numéro de version de l'autre et réécrirait ses réglages.
  projects: [
    { name: 'recette', testIgnore: 'direct.spec.ts' },
    { name: 'direct', testMatch: 'direct.spec.ts', fullyParallel: false, dependencies: ['recette'] },
  ],
  webServer: {
    command: 'npx tsx recette/serveur.ts',
    cwd: '..',
    url: `http://localhost:${PORT}/api/sante`,
    env: { RECETTE_PORT: String(PORT) },
    timeout: 180_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
});

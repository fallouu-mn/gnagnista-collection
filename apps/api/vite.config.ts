import { defineConfig } from 'vitest/config';

// Construit dist/serveur.js pour Node. Les paquets npm restent dans node_modules, seul le code du dépôt est regroupé.
export default defineConfig({
  build: { ssr: 'src/serveur.ts', outDir: 'dist', target: 'node22', sourcemap: true },
  ssr: { noExternal: ['@gnagnista/shared'] },
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: 'test/outils/postgres.ts',
    // Le PC de travail a 8 Go de mémoire : trois fichiers à la fois au plus.
    maxWorkers: 3,
    hookTimeout: 30_000,
    testTimeout: 15_000,
  },
});

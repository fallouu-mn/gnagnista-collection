import { defineConfig } from 'vitest/config';

// Construit dist/serveur.js pour Node. Les paquets npm restent dans node_modules, seul le code du dépôt est regroupé.
export default defineConfig({
  build: { ssr: 'src/serveur.ts', outDir: 'dist', target: 'node22', sourcemap: true },
  ssr: { noExternal: ['@gnagnista/shared'] },
  test: { include: ['test/**/*.test.ts'] },
});

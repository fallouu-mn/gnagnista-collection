import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Seules les variables VITE_… du .env de la racine arrivent dans le site.
  envDir: '../..',
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:3000' } },
  // La liste des fichiers permet au serveur d'annoncer celui de la page demandée (apps/api/src/site.ts).
  build: { target: 'es2022', manifest: true },
  test: { include: ['test/**/*.test.ts', 'src/*/test/**/*.test.{ts,tsx}'] },
});

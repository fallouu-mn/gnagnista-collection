import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Seules les variables VITE_… du .env de la racine arrivent dans le site.
  envDir: '../..',
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:3000' } },
  build: { target: 'es2022' },
  test: { include: ['test/**/*.test.ts', 'src/*/test/**/*.test.{ts,tsx}'] },
});

import { defineConfig } from 'vite';

export default defineConfig({
  base: '/optima/optima/',
  build: { outDir: 'dist/optima', emptyOutDir: true },
  server: { port: 5173 },
});

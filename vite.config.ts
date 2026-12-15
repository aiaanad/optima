import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        prototype: resolve(rootDir, 'prototype/index.html'),
        release: resolve(rootDir, 'release/index.html'),
      },
    },
  },
  plugins: [
    {
      name: 'copy-static-showcase-assets',
      closeBundle() {
        mkdirSync(resolve(rootDir, 'dist/mochi-tetris'), { recursive: true });
        cpSync(
          resolve(rootDir, 'mochi-tetris/index.html'),
          resolve(rootDir, 'dist/mochi-tetris/index.html'),
        );
        cpSync(resolve(rootDir, 'gdd'), resolve(rootDir, 'dist/gdd'), {
          recursive: true,
        });
      },
    },
  ],
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true },
});

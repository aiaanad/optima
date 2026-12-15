import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: './',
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
        const outputDir = resolve(rootDir, 'dist');
        const mochiDir = resolve(outputDir, 'mochi-tetris');
        mkdirSync(mochiDir, { recursive: true });
        copyFileSync(
          resolve(rootDir, 'mochi-tetris/index.html'),
          resolve(mochiDir, 'index.html'),
        );

        const gddDir = resolve(rootDir, 'gdd');
        const outputGddDir = resolve(outputDir, 'gdd');
        mkdirSync(outputGddDir, { recursive: true });
        for (const file of readdirSync(gddDir)) {
          copyFileSync(resolve(gddDir, file), resolve(outputGddDir, file));
        }
      },
    },
  ],
  server: { host: '0.0.0.0', port: 3000, allowedHosts: true },
});

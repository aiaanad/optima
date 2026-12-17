import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['prototype/test/**/*.test.ts', 'release/test/**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
  },
});

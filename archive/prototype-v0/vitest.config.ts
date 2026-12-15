import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['archive/prototype-v0/test/**/*.test.ts'],
    exclude: ['node_modules/**', 'dist/**'],
  },
});

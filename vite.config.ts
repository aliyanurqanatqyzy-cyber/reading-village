import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site from /reading-village/, so the build needs that base path.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/reading-village/' : '/',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));

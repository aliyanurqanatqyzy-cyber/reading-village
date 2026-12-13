import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site from /reading-village/, so the build (and `npm run preview`,
// which serves the build) need that base path. The dev server stays at /.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/reading-village/' : '/',
  // The mock server is loaded lazily; listing it here stops Vite from reloading
  // the page in development the first time the Friends window opens.
  optimizeDeps: { include: ['msw/browser'] },
  // Two pages: the game and the simple version without the village
  build: {
    rollupOptions: {
      input: { main: 'index.html', simple: 'simple.html' },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**'],
  },
}));

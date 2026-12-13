import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests run against the production build (npm run build + preview),
 * the same files GitHub Pages serves. They use the Chrome installed on this computer.
 */
const PORT = 4174;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}/reading-village/`,
    channel: 'chrome',
    viewport: { width: 1280, height: 860 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/reading-village/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

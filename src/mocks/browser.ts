import { setupWorker } from 'msw/browser';
import { createHandlers } from './handlers.js';

/**
 * Starts the pretend server in the browser. Requests to other URLs pass through untouched.
 * BASE_URL makes the worker file load from /reading-village/ on GitHub Pages too.
 */
export async function startMockServer(): Promise<void> {
  const worker = setupWorker(...createHandlers());
  await worker.start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    onUnhandledFrame: 'bypass',
    quiet: true,
  });
}

import { createApiClient } from './client.js';
import { createFriendsApi } from './friends.js';

/**
 * Picks the backend: the real API when VITE_API_URL is set, otherwise the
 * pretend server in the browser. The game only ever sees `friends`.
 */
export function createApi() {
  const realUrl = import.meta.env.VITE_API_URL?.trim();
  const usesMocks = !realUrl;
  let mocks: Promise<void> | null = null;
  const ready = () => {
    if (!usesMocks) return Promise.resolve();
    // Load and start the mock server only the first time friends are needed
    mocks ??= import('../mocks/browser.js').then((m) => m.startMockServer());
    return mocks;
  };
  const client = createApiClient({ baseUrl: realUrl || `${import.meta.env.BASE_URL}api`, ready });
  return { friends: createFriendsApi(client), usesMocks };
}

import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ApiError, createApiClient } from '../src/api/client.js';
import { createFriendsApi, isFriendCode, parseFriend } from '../src/api/friends.js';
import { createHandlers } from '../src/mocks/handlers.js';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const api = () => createFriendsApi(createApiClient({ baseUrl: 'http://village.test/api' }));

describe('friends API against the mock server', () => {
  beforeEach(() => server.use(...createHandlers({ latencyMs: 0 })));

  it('lists friends', async () => {
    const friends = await api().list();
    expect(friends.map((f) => f.name)).toEqual(['Amara', 'Theo', 'Lin', 'Sofia']);
    expect(friends[0]).not.toHaveProperty('recentBooks');
  });

  it('loads a profile', async () => {
    const lin = await api().profile('lin');
    expect(lin).toMatchObject({ name: 'Lin', level: 8, cheersReceived: 31 });
    expect(lin.recentBooks).toHaveLength(3);
  });

  it('sends a cheer and counts it', async () => {
    const result = await api().cheer('theo', 'Great streak!');
    expect(result).toEqual({ friendId: 'theo', message: 'Great streak!', cheersReceived: 5 });
  });

  it('adds a friend by code, once', async () => {
    const client = api();
    const kai = await client.add(' read-2024 ');
    expect(kai.name).toBe('Kai');
    await expect(client.add('READ-2024')).rejects.toMatchObject({
      status: 409,
      message: 'Kai is already your friend.',
    });
    expect((await client.list()).map((f) => f.id)).toContain('kai');
  });

  it('explains wrong codes in plain words', async () => {
    await expect(api().add('hello')).rejects.toMatchObject({
      status: 400,
      message: 'Friend codes look like READ-1234.',
    });
    await expect(api().add('READ-0000')).rejects.toMatchObject({ status: 404 });
  });

  it('returns the weekly leaderboard', async () => {
    const entries = await api().leaderboard();
    expect(entries.find((e) => e.id === 'lin')?.pagesThisWeek).toBe(340);
  });

  it('turns an unknown friend into a 404 ApiError', async () => {
    const error = await api()
      .profile('nobody')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: 'That friend was not found.' });
  });
});

describe('API client safety', () => {
  it('rejects a response with the wrong shape', async () => {
    const { http, HttpResponse } = await import('msw');
    server.use(http.get('*/api/friends', () => HttpResponse.json({ friends: [{ id: 1 }] })));
    await expect(api().list()).rejects.toMatchObject({
      message: 'The server sent something unexpected.',
    });
  });

  it('reports a server that cannot be reached', async () => {
    const client = createApiClient({
      baseUrl: 'http://village.test/api',
      fetchImpl: () => Promise.reject(new TypeError('offline')),
    });
    await expect(createFriendsApi(client).list()).rejects.toMatchObject({ status: 0 });
  });

  it('gives up after the timeout', async () => {
    const client = createApiClient({
      baseUrl: 'http://village.test/api',
      timeoutMs: 20,
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          ),
        ),
    });
    await expect(createFriendsApi(client).list()).rejects.toMatchObject({ status: 408 });
  });

  it('cleans untrusted friend data', () => {
    const friend = parseFriend({
      id: 'x',
      name: 'N'.repeat(500),
      level: 0,
      booksRead: 3,
      pagesThisWeek: 1,
      favoriteBook: null,
      appearance: { style: 'evil', hair: 'javascript:alert(1)' },
      lastActive: '2026-12-14',
    });
    expect(friend.name).toHaveLength(40);
    expect(friend.level).toBe(1);
    expect(friend.appearance.style).toBe('short');
  });

  it('knows what a friend code looks like', () => {
    expect(isFriendCode('read-2024')).toBe(true);
    expect(isFriendCode('READ-20')).toBe(false);
  });
});

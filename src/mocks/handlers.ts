import { HttpResponse, delay, http } from 'msw';
import { CHEER_MESSAGES, type FriendProfile } from '../api/types.js';
import { createJoinableFriends, createMockFriends } from './data.js';

/**
 * A pretend friends server. It keeps its data in memory, checks input like a real
 * server would, and answers after a short delay so loading states can be seen.
 * Paths start with * so they work under any base URL (/api or /reading-village/api).
 */
export function createHandlers({ latencyMs = 300, now = () => new Date() } = {}) {
  const friends = new Map<string, FriendProfile>(createMockFriends(now()).map((f) => [f.id, f]));
  const joinable = createJoinableFriends(now());
  const wait = () => (latencyMs > 0 ? delay(latencyMs) : Promise.resolve());

  const summary = ({ recentBooks: _books, cheersReceived: _cheers, ...friend }: FriendProfile) =>
    friend;
  const notFound = () =>
    HttpResponse.json({ message: 'That friend was not found.' }, { status: 404 });

  return [
    http.get('*/api/friends', async () => {
      await wait();
      return HttpResponse.json({ friends: [...friends.values()].map(summary) });
    }),

    http.get('*/api/friends/:id', async ({ params }) => {
      await wait();
      const friend = friends.get(String(params.id));
      return friend ? HttpResponse.json(friend) : notFound();
    }),

    http.post('*/api/friends', async ({ request }) => {
      await wait();
      const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
      const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
      if (!/^READ-\d{4}$/.test(code)) {
        return HttpResponse.json({ message: 'Friend codes look like READ-1234.' }, { status: 400 });
      }
      const friend = joinable[code];
      if (!friend)
        return HttpResponse.json(
          { message: 'No reader has that code. Check it and try again.' },
          { status: 404 },
        );
      if (friends.has(friend.id)) {
        return HttpResponse.json(
          { message: `${friend.name} is already your friend.` },
          { status: 409 },
        );
      }
      friends.set(friend.id, friend);
      return HttpResponse.json(summary(friend), { status: 201 });
    }),

    http.post('*/api/friends/:id/cheers', async ({ params, request }) => {
      await wait();
      const friend = friends.get(String(params.id));
      if (!friend) return notFound();
      const body = (await request.json().catch(() => null)) as { message?: unknown } | null;
      const message = body?.message;
      if (typeof message !== 'string' || !(CHEER_MESSAGES as readonly string[]).includes(message)) {
        return HttpResponse.json({ message: 'Choose one of the cheers.' }, { status: 400 });
      }
      friend.cheersReceived += 1;
      return HttpResponse.json(
        { friendId: friend.id, message, cheersReceived: friend.cheersReceived },
        { status: 201 },
      );
    }),

    http.get('*/api/leaderboard', async () => {
      await wait();
      const entries = [...friends.values()].map(({ id, name, pagesThisWeek }) => ({
        id,
        name,
        pagesThisWeek,
      }));
      return HttpResponse.json({ entries });
    }),
  ];
}

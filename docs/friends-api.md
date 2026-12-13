# Friends API

The game talks to this API through `src/api/`. Until a real server exists, the same
endpoints are answered in the browser by Mock Service Worker (`src/mocks/handlers.ts`).

## Switching to a real backend

1. Implement the endpoints below (for example in the NestJS `reading-tracker-api`).
2. Create `.env.local` with `VITE_API_URL=https://your-server.example.com/api`.
3. Restart `npm run dev`. With `VITE_API_URL` set, the mock server is not started.

The server must allow the game's origin with CORS. Errors should return JSON
`{ "message": "Text that can be shown to the player." }` with a fitting status code.

## Types

```ts
interface Appearance {
  style: 'short' | 'braid' | 'curls' | 'beanie';
  hair: string; // #rrggbb from the character colour lists
  skin: string;
  coat: string;
  scarf: string;
}

interface Friend {
  id: string;
  name: string;
  level: number;
  booksRead: number;
  pagesThisWeek: number;
  favoriteBook: string | null;
  appearance: Appearance;
  lastActive: string; // ISO date
}

interface FriendProfile extends Friend {
  recentBooks: Array<{ title: string; author: string }>;
  cheersReceived: number;
}
```

## Endpoints

| Method | Path                       | Body                    | Success                                               | Errors                                                |
| ------ | -------------------------- | ----------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| GET    | `/friends`                 |                         | `200 { friends: Friend[] }`                           |                                                       |
| GET    | `/friends/:id`             |                         | `200 FriendProfile`                                   | `404`                                                 |
| POST   | `/friends`                 | `{ code: "READ-1234" }` | `201 Friend`                                          | `400` bad code, `404` unknown, `409` already a friend |
| POST   | `/friends/:id/cheers`      | `{ message }`           | `201 { friendId, message, cheersReceived }`           | `400`, `404`                                          |
| GET    | `/leaderboard?period=week` |                         | `200 { entries: Array<{ id, name, pagesThisWeek }> }` |                                                       |

`message` for cheers is one of: `Keep reading!`, `Great streak!`, `Happy reading!`,
`Loved your last book pick!`.

The client checks every response (`src/api/friends.ts`). Values of the wrong type
are rejected, long strings are cut and unknown colours fall back to defaults.

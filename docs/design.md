# Design document: Reading Village

One page on what the system does, its limits, and why I chose this design.

## Goal

A reading tracker that feels like a game. The player walks around a pixel village and
logs pages, and the village grows with every book. It must work for one person with no
account and no server, and still be usable with a keyboard and a screen reader.

## Architecture

```mermaid
flowchart LR
    Player([Player]) --> UI[UI: HTML dialogs and panels]
    Player --> Game[Game: Canvas engine]
    UI -->|typed actions| Store[(Store + pure reducer)]
    Game -->|typed actions| Store
    Store -->|state| UI
    Store -->|state| Game
    Store <-->|debounced autosave| Save[Save manager]
    Save <--> IDB[(IndexedDB)]
    Store -->|friends| API[API client: typed fetch]
    API -->|VITE_API_URL not set| Mock[Mock Service Worker]
    API -.->|VITE_API_URL set| Server[Real backend]
```

Everything runs in the browser. The game (Canvas) and the simple page (plain HTML)
both read and change one store, so they share one save. Only the friends feature talks
to a network, and until a real server exists a mock answers in its place.

## Decisions and why

| Decision                                | Why                                                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| One store with a pure reducer           | XP, quests, streaks and stats become plain functions that are easy to test (238 unit tests), and the game and the simple page reuse the same rules. |
| IndexedDB instead of localStorage       | A save holds books, notes, quotes and letters. IndexedDB handles more data and does not block the page while writing.                               |
| Versioned saves with migrations         | The save format changed five times (v1 to v5). Migrations keep old progress, and validation stops a hand-edited file from breaking the game.        |
| Autosave after 300 ms, and on tab close | Many quick changes become one write. A flush on close fixed a bug where a save was lost when the tab closed too fast.                               |
| Canvas drawn in code, no image files    | No assets to load or license, and static parts are drawn once into off-screen canvases to keep 60 fps.                                              |
| No UI framework                         | The UI is a set of dialogs. Plain DOM keeps the bundle small and keeps focus and labels under my control for accessibility.                         |
| A simple HTML page next to the game     | A canvas is hard to use with a screen reader. The simple page offers every feature as normal sections with the same save.                           |
| Mock Service Worker for friends         | The client code is the same as with a real server. Setting `VITE_API_URL` switches to a real backend with no code changes.                          |
| Check every API response in the client  | A server can send bad data. Values of the wrong type are rejected and unknown colours fall back to defaults.                                        |

## Limits

- **No accounts and no sync.** A save lives in one browser. Export and import as JSON is
  the way to move it.
- **Friends are fake.** The data comes from the mock server until a backend is built.
- **Clearing browser data deletes the save.** Export is the backup.
- **Local time decides the season** and the daily and weekly quests.

## What I would do next

1. Build the friends backend (the API is described in [friends-api.md](friends-api.md)).
2. Add accounts, so saves sync between devices.
3. Look up real book data (title, pages, cover) when adding a book.

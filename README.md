# Reading Village

A cozy pixel village that is also a real reading tracker. Walk around, step into houses,
log the pages you read, and watch the village grow with you: every finished book lights
another lamp, new levels open new places, and the villagers give you reading quests.

[![Reading Village demo video: walking the village, logging pages, claiming a quest](docs/demo-poster.jpg)](docs/demo.mp4)

**[▶ Watch the demo video](docs/demo.mp4)**
· Prefer a plain page? [Use the simple version](https://aliyanurqanatqyzy-cyber.github.io/reading-village/simple.html).

| Spring on the village square                                         | A winter night                                                                 | Logging pages at the desk                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| ![The village square in spring](docs/screenshots/village-spring.png) | ![The cabin at night with glowing windows](docs/screenshots/village-night.png) | ![The reading desk panel](docs/screenshots/reading-desk.png) |

## Features

**A village to explore**

- Top-down village drawn entirely in code on HTML Canvas: no image files.
- Four seasons that follow the real month (snow and string lights in winter, cherry
  blossom in spring, sunflowers in summer, pumpkins and falling leaves in autumn).
- Day and night: at night lamps, windows, camp fires and a turning lighthouse beam glow.
- Nine buildings you can walk into, each with furniture you can use.
- Villagers who walk their routes, a librarian owl, and Biscuit the fox who follows you.
- Levels open new zones behind fog, gates and a broken bridge: a market street,
  a park with a wishing fountain, a forest camp, a hill lookout, a train station
  and a secret garden.
- Minimap, a full map with fast travel, an emote wheel and five hidden bookmarks.

**A real reading tracker**

- Currently reading: progress bars and page logging at your desk.
- Reading list with add, edit, delete, search and filter.
- Finished books as spines on a shelf, with ratings, dates, notes and quotes.
- Reading timer that keeps running while you walk around.
- Stats drawn in plain SVG: books per month, pages per week, a reading calendar.
- Letters to your future self on eight kinds of paper.

**A game loop around reading**

- Story quests from villagers, plus daily and weekly quests.
- XP (1 per page, a bonus per finished book), levels and coins.
- A public-domain classic as a reward for every level, with a link to its free text.
- A market stall with outfit colours, cabin decorations, fox accessories and themes.
- Badges for milestones.

**Friends (demo)**

- Friend list, profiles, reading cheers and a weekly leaderboard.
- Served by a mock backend (Mock Service Worker) until a real API is connected.

## Controls

| Key                                                               | Action                                       |
| ----------------------------------------------------------------- | -------------------------------------------- |
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrow keys | Walk                                         |
| <kbd>Shift</kbd>                                                  | Run                                          |
| <kbd>E</kbd>                                                      | Talk, enter a building, use furniture        |
| <kbd>J</kbd>                                                      | Quest log and badges                         |
| <kbd>M</kbd>                                                      | Village map and fast travel                  |
| <kbd>F</kbd>                                                      | Friends                                      |
| <kbd>Q</kbd>                                                      | Emote wheel (then <kbd>1</kbd>–<kbd>4</kbd>) |
| <kbd>Esc</kbd>                                                    | Close a window or a conversation             |

On phones and tablets there is an on-screen joystick and Use, Quests and Map buttons.

## Accessibility

- **Skip the village**: the first Tab stop leads to a simple page with every feature
  as normal sections, sharing the same save.
- Every window is a `<dialog>` with a focus trap, Esc to close, and focus returned
  to where you were.
- All choices are real form controls with labels; errors are linked with
  `aria-invalid` and `aria-describedby`.
- Charts have a text description and a table of the numbers.
- `prefers-reduced-motion` turns off weather, typing text, bobbing and the turning beam.
- Text on coloured book covers is chosen by WCAG contrast; automated axe-core checks
  report no violations.

## Tech

- **TypeScript** (strict), **Vite**, no UI framework: plain DOM and Canvas 2D.
- **State**: one store with typed actions and a pure reducer; rules (XP, quests,
  streaks, stats, shop) are pure functions.
- **Saves**: IndexedDB with versioned save files and migrations (v1 → v5), export and
  import as JSON, validation of everything loaded.
- **API layer**: a typed `fetch` client with timeouts and response validation;
  **Mock Service Worker** answers the friends API in the browser.
- **Audio**: Web Audio API, no sound files.
- **Tests**: Vitest (238 unit tests) and Playwright end-to-end tests with axe-core.
- **Quality**: ESLint (typescript-eslint), Prettier, GitHub Actions for tests and deploys.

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

Everything runs in the browser. The game and the simple page share one store and one
save. Only friends talk to a network, and a mock answers until a real server exists.
The reasons behind these choices, and the limits, are in the
[design document](docs/design.md).

## Run it locally

You need [Node.js](https://nodejs.org/) 20 or newer.

```bash
git clone git@github.com:aliyanurqanatqyzy-cyber/reading-village.git
cd reading-village
npm install
npm run dev          # http://localhost:5173
```

| Command            | What it does                                              |
| ------------------ | --------------------------------------------------------- |
| `npm run dev`      | Start the development server                              |
| `npm run build`    | Type-check and build to `dist/`                           |
| `npm run preview`  | Serve the build at `/reading-village/`, like GitHub Pages |
| `npm test`         | Unit tests (Vitest)                                       |
| `npm run test:e2e` | End-to-end tests (Playwright, uses your installed Chrome) |
| `npm run lint`     | Type-check and lint                                       |
| `npm run format`   | Format with Prettier                                      |

Handy development URLs: `?season=spring` to preview a season, `?level=8` to preview
all zones (not saved), `?debug` for the frame rate and `?debug=collisions` to see
solid tiles. `/preview/world.html` shows the whole map and `/preview/seasons.html`
compares the four palettes.

### Connecting a real backend

Friends use `src/api/`. Set `VITE_API_URL` in `.env.local` (see `.env.example`) and the
mock server is no longer started. The endpoints and response shapes are documented in
[docs/friends-api.md](docs/friends-api.md).

## Project structure

```
src/
├─ app/        start-up shared by both pages
├─ core/       store, actions, reducer and pure rules (XP, quests, stats…)
├─ save/       IndexedDB storage, save files, migrations, save manager
├─ api/        typed API client and the friends API
├─ mocks/      Mock Service Worker handlers and fake friends
├─ content/    quests, villagers, quotes, classics, shop items, badges
├─ game/       engine, map, collisions, camera, sprites, lighting, NPCs, pet
├─ ui/         HUD, dialogs, panels, quest log, map, friends, settings
└─ styles/     CSS with design tokens and themes
tests/         unit tests, and e2e/ for Playwright
```

## What I learned

- **Separating rules from pixels.** Keeping XP, quests and stats as pure functions made
  them easy to test, and let the game and the simple page share all the logic.
- **Saving data you can trust later.** Versioned saves with migrations meant the save
  format could change five times without losing anyone's progress, and validating
  loaded data keeps a hand-edited file from breaking the game.
- **Drawing for performance.** Static parts of the world are drawn once into
  off-screen canvases; each frame only copies what is visible, which keeps 60 fps.
- **Accessibility is design work, not a checklist.** A canvas game is hard to make
  accessible, so the simple page offers every feature as plain HTML. Automated checks
  found real problems (cover text contrast, focus after closing windows) that I fixed.
- **Testing finds real bugs.** Browser tests caught a timer that could not be stopped,
  a notes form that hid its own error, and a save that was lost when a tab closed
  too quickly.

## Credits

- Book quotes and level-reward books are from works in the public domain, with free
  texts linked from [Project Gutenberg](https://www.gutenberg.org/).
- Fonts: [Alegreya and Alegreya Sans](https://www.huertatipografica.com/en) by
  Huerta Tipográfica (SIL Open Font License), self-hosted with Fontsource.
- All pixel art, characters and text in the village are original.

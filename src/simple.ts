/**
 * "Skip the village": every feature as plain sections on one accessible page.
 * It reuses the game's panels and save, so nothing is written twice.
 */
import '@fontsource/alegreya/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/creator.css';
import './styles/panels.css';
import './styles/hud.css';
import './styles/themes.css';
import './styles/simple.css';

import { createApi } from './api/index.js';
import { bootApp, requireElement } from './app/boot.js';
import { watchProgression } from './app/progression.js';
import { rewardBookForLevel } from './content/reward-books.js';
import { createDemoLibrary } from './content/demo-books.js';
import { dayKey } from './core/rules/books.js';
import { currentStreak, pagesBetween, weekKey } from './core/rules/streak.js';
import { levelFromXp } from './core/rules/xp.js';
import type { GameState } from './core/types.js';
import { el } from './ui/dom.js';
import { plural } from './ui/format.js';
import { createFriends } from './ui/friends.js';
import { PANELS } from './ui/panels/index.js';
import type { PanelContext, PanelDefinition } from './ui/panels/panel-host.js';
import { rerender } from './ui/panels/rerender.js';
import { renderQuestList } from './ui/quest-log.js';
import { createSettings } from './ui/settings.js';

interface SimpleSection {
  id: string;
  title: string;
  /** Hidden until the player reaches this level, like the places in the village. */
  level?: number;
  render(root: HTMLElement, state: GameState): void;
}

async function start() {
  const { store, saves, toaster } = await bootApp();
  const ctx: PanelContext = {
    getState: () => store.getState(),
    dispatch: (action) => store.dispatch(action),
    refresh: () => renderAll(),
    toaster,
    newId: () => crypto.randomUUID(),
    now: () => new Date(),
  };
  const panel = (def: PanelDefinition) => (root: HTMLElement, state: GameState) =>
    def.render(root, state, ctx);

  const sections: SimpleSection[] = [
    {
      id: 'progress',
      title: 'Your progress',
      render: (root, state) => root.append(progress(state)),
    },
    {
      id: 'quests',
      title: 'Quests and badges',
      render: (root) => renderQuestList(root, { store, toaster, canAccept: true }),
    },
    { id: 'reading', title: 'Currently reading', render: panel(PANELS['cabin-desk']) },
    { id: 'timer', title: 'Reading timer', render: panel(PANELS['clock-tower']) },
    { id: 'list', title: 'Reading list', render: panel(PANELS.library) },
    { id: 'finished', title: 'Finished books', render: panel(PANELS.bookshelf) },
    { id: 'stats', title: 'Stats', render: panel(PANELS.observatory) },
    { id: 'letters', title: 'Letters to future you', render: panel(PANELS['post-office']) },
    { id: 'shop', title: 'Market stall', render: panel(PANELS.shop) },
    { id: 'classics', title: 'Free classics', level: 3, render: panel(PANELS.bookshop) },
    { id: 'cafe', title: 'Café special', level: 3, render: panel(PANELS.cafe) },
    { id: 'journey', title: 'Your journey', level: 6, render: panel(PANELS.lookout) },
    { id: 'worlds', title: 'Book worlds', level: 7, render: panel(PANELS.station) },
  ];

  const toc = requireElement('toc', HTMLUListElement);
  const container = requireElement('sections', HTMLDivElement);
  const bodies = new Map<string, HTMLElement>();

  function build() {
    const level = store.getState().progress.level;
    const visible = sections.filter((s) => (s.level ?? 1) <= level);
    toc.replaceChildren(
      ...visible.map((s) => el('li', {}, el('a', { href: `#${s.id}` }, s.title))),
    );
    container.replaceChildren(
      ...visible.map((s) => {
        const body = el('div', { class: 'simple-section__body' });
        bodies.set(s.id, body);
        return el(
          'section',
          { id: s.id, class: 'simple-section', 'aria-labelledby': `${s.id}-title`, tabindex: -1 },
          el('h2', { id: `${s.id}-title`, class: 'simple-section__title' }, s.title),
          body,
        );
      }),
    );
  }

  function renderAll() {
    const state = store.getState();
    document.body.dataset.theme = state.inventory.theme;
    for (const section of sections) {
      const body = bodies.get(section.id);
      if (body) rerender(body, () => section.render(body, state));
    }
  }

  watchProgression({
    store,
    saves,
    toaster,
    ready: () => true,
    onLevelUp: (_from, to) => {
      const book = rewardBookForLevel(to);
      toaster.show(
        `Level ${to}!${book ? ` New on your reading list: ${book.title}.` : ''}`,
        'success',
      );
    },
  });

  let shownLevel = store.getState().progress.level;
  build();
  renderAll();
  store.subscribe((state) => {
    if (state.progress.level !== shownLevel) {
      shownLevel = state.progress.level;
      build();
    }
    renderAll();
  });

  const toolbar = requireElement('toolbar', HTMLDivElement);
  const { friends: friendsApi, usesMocks } = createApi();
  createFriends({
    api: friendsApi,
    usesMocks,
    store,
    toaster,
    mount: toolbar,
    onOpenChange: () => {},
  });
  createSettings({
    store,
    saves,
    toaster,
    mount: toolbar,
    onOpenChange: () => {},
    onGameReplaced: () => window.location.reload(),
    onEditCharacter: () => (window.location.href = './'),
    onAddDemo: () => store.dispatch({ type: 'books/demoAdded', ...createDemoLibrary(new Date()) }),
  });
}

/** Level, XP and the same reading numbers as the game's top bar, as a list. */
function progress(state: GameState): HTMLElement {
  const now = new Date();
  const info = levelFromXp(state.progress.xp);
  const fact = (label: string, value: string) =>
    el('div', {}, el('dt', {}, label), el('dd', {}, value));
  return el(
    'section',
    { class: 'card', 'aria-label': 'Numbers' },
    el(
      'dl',
      { class: 'stats-row stats-row--grid' },
      fact('Level', String(info.level)),
      fact('XP to next level', `${info.current} of ${info.needed}`),
      fact('Coins', String(state.progress.coins)),
      fact('Books finished', String(state.books.filter((b) => b.status === 'finished').length)),
      fact('Pages this week', String(pagesBetween(state.readingLog, weekKey(now), dayKey(now)))),
      fact('Reading streak', plural(currentStreak(state.readingLog, now), 'day')),
      fact('Bookmarks found', `${state.world.bookmarks.length} of 5`),
    ),
  );
}

void start();

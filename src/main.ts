import '@fontsource/alegreya/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/ui.css';
import './styles/creator.css';
import './styles/panels.css';

import { createGameStore } from './core/game-store.js';
import { createGame } from './game/engine.js';
import { getSeason } from './game/season.js';
import { SaveError } from './save/save-file.js';
import { createSaveManager } from './save/save-manager.js';
import { createIndexedDbStorage, createMemoryStorage, type SaveStorage } from './save/storage.js';
import { createDemoLibrary } from './content/demo-books.js';
import { createCharacterCreator } from './ui/character-creator.js';
import { PANELS } from './ui/panels/index.js';
import { createPanelHost } from './ui/panels/panel-host.js';
import { createHint } from './ui/hint.js';
import { createSettings } from './ui/settings.js';
import { createToaster } from './ui/toast.js';

function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing #${id} in index.html`);
  return element;
}

/** IndexedDB can be missing, for example in some private browsing modes. */
function pickStorage(): { storage: SaveStorage; persistent: boolean } {
  if (typeof indexedDB === 'undefined')
    return { storage: createMemoryStorage(), persistent: false };
  return { storage: createIndexedDbStorage(), persistent: true };
}

async function start() {
  const params = new URLSearchParams(window.location.search);
  const debug = params.has('debug');
  const toaster = createToaster();
  const store = createGameStore();
  const { storage, persistent } = pickStorage();

  const saves = createSaveManager({
    store,
    storage,
    onError: () =>
      toaster.show(
        'Your progress could not be saved. Export a save in Settings to keep it.',
        'error',
      ),
  });

  try {
    await saves.load();
  } catch (error) {
    const reason = error instanceof SaveError ? error.message : 'Your save could not be read.';
    toaster.show(`${reason} Autosave is paused so your old save stays safe.`, 'error');
  }
  if (!persistent)
    toaster.show('This browser cannot store saves. Use Export save to keep your progress.');

  // Development only: ?level=5 previews a level without touching the save
  const levelOverride = import.meta.env.DEV ? Number(params.get('level')) || null : null;
  const currentLevel = () => levelOverride ?? store.getState().progress.level;

  const stage = requireElement('stage', HTMLElement);
  const hint = createHint(stage);
  const fpsElement = requireElement('fps', HTMLOutputElement);
  fpsElement.hidden = !debug;

  const game = createGame(requireElement('game', HTMLCanvasElement), {
    season: getSeason(new Date(), params.get('season')),
    debug,
    fpsElement: debug ? fpsElement : null,
    startPosition: store.getState().world.position,
    level: currentLevel(),
    appearance: store.getState().profile.appearance,
    onPlayerMoved: (position) => store.dispatch({ type: 'world/playerMoved', position }),
    onHint: (text) => hint.show(text),
    onEnterBuilding: (building) =>
      store.dispatch({ type: 'world/placeVisited', placeId: building }),
    onOpenPanel: (panel) => {
      if (panel === 'wardrobe') openCreator('edit');
      else panels.open(PANELS[panel]);
    },
  });

  // Development only, with ?debug: lets automated tests move around quickly
  if (import.meta.env.DEV && debug) {
    Object.assign(window, { __readingVillage: { game, store } });
  }

  const panels = createPanelHost({
    store,
    toaster,
    onOpenChange: (open) => game.setInputEnabled(!open),
    onLeaveBuilding: () => game.leaveBuilding(),
  });
  const addDemo = () =>
    store.dispatch({ type: 'books/demoAdded', ...createDemoLibrary(new Date()) });
  store.subscribe((state, previous) => {
    game.setLevel(currentLevel());
    if (state.profile.appearance !== previous.profile.appearance)
      game.setAppearance(state.profile.appearance);
  });

  const creator = createCharacterCreator({
    onOpenChange: (open) => game.setInputEnabled(!open),
    onSubmit: ({ name, appearance, mode }) => {
      if (mode === 'create') {
        store.dispatch({
          type: 'profile/created',
          name,
          appearance,
          createdAt: new Date().toISOString(),
        });
        addDemo(); // a few classics so the village is not empty
        toaster.show(`Welcome to the village, ${name}!`, 'success');
      } else {
        store.dispatch({ type: 'profile/updated', name, appearance });
        toaster.show('Your look is saved.', 'success');
      }
    },
  });
  const openCreator = (mode: 'create' | 'edit') => {
    const { name, appearance } = store.getState().profile;
    creator.open(mode, { name, appearance });
  };
  // First visit: the traveler must be created before playing
  if (!store.getState().profile.createdAt) openCreator('create');

  createSettings({
    saves,
    toaster,
    mount: requireElement('toolbar', HTMLDivElement),
    onOpenChange: (open) => game.setInputEnabled(!open),
    // Simplest safe way to start over with new data: reload the page
    onGameReplaced: () => window.location.reload(),
    onEditCharacter: () => openCreator('edit'),
    onAddDemo: addDemo,
    store,
  });

  // Save right away when the tab is hidden or closed
  const flush = () => void saves.flush();
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });

  // During development Vite reloads modules; stop the old game so two never run at once
  import.meta.hot?.dispose(() => {
    game.destroy();
    saves.destroy();
    window.removeEventListener('pagehide', flush);
  });
}

void start();

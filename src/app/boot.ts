import { createGameStore, type GameStore } from '../core/game-store.js';
import { SaveError } from '../save/save-file.js';
import { createSaveManager, type SaveManager } from '../save/save-manager.js';
import { createIndexedDbStorage, createMemoryStorage } from '../save/storage.js';
import { createToaster, type Toaster } from '../ui/toast.js';

export interface App {
  store: GameStore;
  saves: SaveManager;
  toaster: Toaster;
  /** Stops autosave listeners (for hot reload in development). */
  dispose(): void;
}

/**
 * Shared start-up for the game and the simple page: load the save into a store
 * and keep saving it. Both pages use the same save, so progress is shared.
 */
export async function bootApp(): Promise<App> {
  const toaster = createToaster();
  const store = createGameStore();
  const persistent = typeof indexedDB !== 'undefined';
  const saves = createSaveManager({
    store,
    storage: persistent ? createIndexedDbStorage() : createMemoryStorage(),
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

  // Save right away when the tab is hidden or closed
  const flush = () => void saves.flush();
  const onVisibility = () => {
    if (document.hidden) flush();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    store,
    saves,
    toaster,
    dispose() {
      saves.destroy();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}

export function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing #${id} in the page`);
  return element;
}

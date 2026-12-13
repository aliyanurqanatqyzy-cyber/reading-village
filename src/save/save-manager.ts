import type { GameStore } from '../core/game-store.js';
import type { GameState } from '../core/types.js';
import { migrateSave } from './migrations.js';
import { SaveError, toSaveFile } from './save-file.js';
import type { SaveStorage } from './storage.js';

export interface SaveManagerOptions {
  store: GameStore;
  storage: SaveStorage;
  /** Wait this long after a change before writing, so many changes become one write. */
  delayMs?: number;
  onError?: (error: unknown) => void;
}

export interface SaveManager {
  /** When the game was last written to storage (or loaded from it). */
  readonly lastSavedAt: Date | null;
  /**
   * Loads the saved game into the store. Returns false if there was no save yet.
   * If the save cannot be read, autosave pauses so the broken save is never overwritten.
   */
  load(): Promise<boolean>;
  /** Writes immediately, for example when the tab is closing. */
  flush(): Promise<void>;
  exportJson(): string;
  /** Replaces the current game with an exported save. Throws SaveError on bad data. */
  importJson(text: string): Promise<void>;
  /** Deletes the save and starts a new game. */
  reset(): Promise<void>;
  destroy(): void;
}

export function createSaveManager({
  store,
  storage,
  delayMs = 300,
  onError,
}: SaveManagerOptions): SaveManager {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dirty = false;
  let writing: Promise<void> = Promise.resolve();
  let paused = false;
  let lastSavedAt: Date | null = null;

  async function write(state: GameState) {
    const file = toSaveFile(state);
    // Chain writes so an older state can never finish after a newer one
    writing = writing
      .then(() => storage.write(file))
      .then(
        () => {
          lastSavedAt = new Date(file.savedAt);
        },
        (error: unknown) => {
          // Keep the changes marked unsaved, so the next flush (or closing the tab) tries again
          dirty = true;
          onError?.(error);
        },
      );
    await writing;
  }

  function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!dirty || paused) return writing;
    dirty = false;
    return write(store.getState());
  }

  // Throttle: the first change starts a timer; changes during the wait are saved together
  const unsubscribe = store.subscribe(() => {
    dirty = true;
    timer ??= setTimeout(() => void flush(), delayMs);
  });

  return {
    get lastSavedAt() {
      return lastSavedAt;
    },

    async load() {
      try {
        const raw = await storage.read();
        if (raw === undefined || raw === null) return false;
        store.dispatch({ type: 'game/loaded', state: migrateSave(raw) });
        dirty = false; // what we just loaded is already saved
        lastSavedAt = readSavedAt(raw);
        return true;
      } catch (error) {
        paused = true;
        throw error;
      }
    },

    flush,

    exportJson: () => JSON.stringify(toSaveFile(store.getState()), null, 2),

    async importJson(text) {
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch (cause) {
        throw new SaveError('This file is not valid JSON.', { cause });
      }
      store.dispatch({ type: 'game/loaded', state: migrateSave(raw) });
      paused = false;
      dirty = true;
      await flush();
    },

    async reset() {
      if (timer) clearTimeout(timer);
      timer = null;
      await writing;
      await storage.clear();
      store.dispatch({ type: 'game/reset' });
      lastSavedAt = null;
      paused = false;
      dirty = false;
    },

    destroy() {
      unsubscribe();
      if (timer) clearTimeout(timer);
    },
  };
}

function readSavedAt(raw: unknown): Date | null {
  if (typeof raw !== 'object' || raw === null || !('savedAt' in raw)) return null;
  const date = new Date(String(raw.savedAt));
  return Number.isNaN(date.getTime()) ? null : date;
}

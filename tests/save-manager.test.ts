import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGameStore } from '../src/core/game-store.js';
import { createInitialState } from '../src/core/initial-state.js';
import { CURRENT_SCHEMA_VERSION, SaveError, toSaveFile } from '../src/save/save-file.js';
import { createSaveManager } from '../src/save/save-manager.js';
import { createIndexedDbStorage, createMemoryStorage } from '../src/save/storage.js';

describe('IndexedDB storage', () => {
  it('writes, reads and clears a save', async () => {
    const storage = createIndexedDbStorage(new IDBFactory());
    expect(await storage.read()).toBeUndefined();

    const file = toSaveFile(createInitialState(), new Date('2026-12-14T10:00:00Z'));
    await storage.write(file);
    expect(await storage.read()).toEqual(file);

    await storage.clear();
    expect(await storage.read()).toBeUndefined();
  });
});

describe('save manager', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('loads an existing save into the store', async () => {
    const saved = createInitialState();
    saved.progress.coins = 99;
    const store = createGameStore();
    const manager = createSaveManager({ store, storage: createMemoryStorage(toSaveFile(saved)) });

    expect(await manager.load()).toBe(true);
    expect(store.getState().progress.coins).toBe(99);
  });

  it('reports that there is no save yet', async () => {
    const manager = createSaveManager({ store: createGameStore(), storage: createMemoryStorage() });
    expect(await manager.load()).toBe(false);
  });

  it('groups quick changes into one write after the delay', async () => {
    const storage = createMemoryStorage();
    const write = vi.spyOn(storage, 'write');
    const store = createGameStore();
    createSaveManager({ store, storage, delayMs: 1000 });

    store.dispatch({ type: 'world/placeVisited', placeId: 'cabin' });
    store.dispatch({ type: 'world/placeVisited', placeId: 'library' });
    expect(write).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    expect(write).toHaveBeenCalledTimes(1);
    const file = write.mock.calls[0]![0];
    expect(file.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(file.state.world.visited).toEqual(['cabin', 'library']);
  });

  it('round-trips a game through export and import', async () => {
    const source = createGameStore();
    source.dispatch({ type: 'world/placeVisited', placeId: 'observatory' });
    const json = createSaveManager({ store: source, storage: createMemoryStorage() }).exportJson();

    const storage = createMemoryStorage();
    const target = createGameStore();
    await createSaveManager({ store: target, storage }).importJson(json);

    expect(target.getState()).toEqual(source.getState());
    expect(await storage.read()).toMatchObject({ state: source.getState() });
  });

  it('rejects an import that is not JSON', async () => {
    const manager = createSaveManager({ store: createGameStore(), storage: createMemoryStorage() });
    await expect(manager.importJson('{ not json')).rejects.toThrow(SaveError);
  });

  it('never overwrites a save it could not read', async () => {
    const broken = { schemaVersion: CURRENT_SCHEMA_VERSION + 5, savedAt: '', state: {} };
    const storage = createMemoryStorage(broken);
    const store = createGameStore();
    const manager = createSaveManager({ store, storage, delayMs: 10 });

    await expect(manager.load()).rejects.toThrow(SaveError);
    store.dispatch({ type: 'world/placeVisited', placeId: 'cabin' });
    await vi.advanceTimersByTimeAsync(50);
    await manager.flush();
    expect(await storage.read()).toEqual(broken);
  });

  it('deletes the save and starts over on reset', async () => {
    const storage = createMemoryStorage(toSaveFile(createInitialState()));
    const store = createGameStore();
    const manager = createSaveManager({ store, storage });
    store.dispatch({ type: 'world/placeVisited', placeId: 'cabin' });

    await manager.reset();
    expect(await storage.read()).toBeUndefined();
    expect(store.getState()).toEqual(createInitialState());
  });
});

describe('save manager timestamps', () => {
  it('knows when the loaded save was written', async () => {
    const file = toSaveFile(createInitialState(), new Date('2026-12-14T08:30:00Z'));
    const manager = createSaveManager({
      store: createGameStore(),
      storage: createMemoryStorage(file),
    });
    expect(manager.lastSavedAt).toBeNull();
    await manager.load();
    expect(manager.lastSavedAt?.toISOString()).toBe('2026-12-14T08:30:00.000Z');
  });
});

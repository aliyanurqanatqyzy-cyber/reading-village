import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/initial-state.js';
import { migrateSave, normalizeState, type Migration } from '../src/save/migrations.js';
import { CURRENT_SCHEMA_VERSION, SaveError, toSaveFile } from '../src/save/save-file.js';

describe('migrateSave', () => {
  it('reads a current save unchanged', () => {
    const state = createInitialState();
    state.progress.coins = 12;
    expect(migrateSave(toSaveFile(state))).toEqual(state);
  });

  it('runs every migration in order from the old version to the target', () => {
    const migrations: Record<number, Migration> = {
      1: (s) => ({ ...s, profile: { name: 'From v1' } }),
      2: (s) => ({ ...s, progress: { level: 3, xp: 0, coins: 5 } }),
    };
    const result = migrateSave({ schemaVersion: 1, state: {} }, migrations, 3);
    expect(result.profile.name).toBe('From v1');
    expect(result.progress).toEqual({ level: 3, xp: 0, coins: 5 });
  });

  it('fails clearly when a migration step is missing', () => {
    expect(() => migrateSave({ schemaVersion: 1, state: {} }, {}, 2)).toThrow(SaveError);
  });

  it('refuses saves from a newer game version', () => {
    const raw = { schemaVersion: CURRENT_SCHEMA_VERSION + 1, state: {} };
    expect(() => migrateSave(raw)).toThrow(/newer version/);
  });

  it.each([
    null,
    42,
    'text',
    [],
    { schemaVersion: 1 },
    { state: {} },
    { schemaVersion: 0, state: {} },
  ])('rejects invalid data: %j', (raw) => {
    expect(() => migrateSave(raw)).toThrow(SaveError);
  });
});

describe('normalizeState', () => {
  it('fills missing parts with defaults', () => {
    expect(normalizeState({})).toEqual(createInitialState());
  });

  it('drops values of the wrong type', () => {
    const state = normalizeState({
      profile: { name: 42 },
      progress: { level: -3, xp: 'lots', coins: 7.9 },
      world: { position: { x: 'a', y: 1 }, visited: ['cabin', 3, null] },
      settings: { sound: 'yes', theme: 'neon' },
    });
    expect(state.profile.name).toBe('');
    expect(state.progress).toEqual({ level: 1, xp: 0, coins: 7 });
    expect(state.world).toEqual({ position: null, visited: ['cabin'] });
    expect(state.settings).toEqual({ sound: false, theme: 'day' });
  });
});

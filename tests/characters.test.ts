import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPEARANCE,
  HAIR_COLORS,
  MAX_NAME_LENGTH,
  cleanName,
  randomAppearance,
  sanitizeAppearance,
} from '../src/content/characters.js';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import { createRng } from '../src/game/random.js';

describe('sanitizeAppearance', () => {
  it('keeps valid choices', () => {
    const look = {
      style: 'curls',
      hair: HAIR_COLORS[3]!.id,
      skin: '#8D5A3B',
      coat: '#18B892',
      scarf: '#FFC933',
    };
    expect(sanitizeAppearance(look)).toEqual(look);
  });

  it('replaces anything unknown with the default, field by field', () => {
    const result = sanitizeAppearance({
      style: 'mohawk',
      hair: '#123456',
      skin: 42,
      coat: '#18B892',
    });
    expect(result).toEqual({ ...DEFAULT_APPEARANCE, coat: '#18B892' });
  });

  it.each([null, undefined, 'blue', []])('falls back to the default for %j', (raw) => {
    expect(sanitizeAppearance(raw)).toEqual(DEFAULT_APPEARANCE);
  });
});

describe('cleanName', () => {
  it('trims and squeezes spaces', () => {
    expect(cleanName('   Ana    Maria  ')).toBe('Ana Maria');
  });

  it('limits the length', () => {
    expect(cleanName('x'.repeat(50))).toHaveLength(MAX_NAME_LENGTH);
  });

  it('returns an empty string for blank input', () => {
    expect(cleanName('   ')).toBe('');
  });
});

describe('randomAppearance', () => {
  it('always gives a valid look with different coat and scarf colours', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const look = randomAppearance(rng);
      expect(sanitizeAppearance(look)).toEqual(look);
      expect(look.coat).not.toBe(look.scarf);
    }
  });
});

describe('profile actions', () => {
  const look = { ...DEFAULT_APPEARANCE, style: 'braid' as const };

  it('creates the character once', () => {
    const state = reducer(createInitialState(), {
      type: 'profile/created',
      name: 'Juniper',
      appearance: look,
      createdAt: '2026-12-14T09:00:00.000Z',
    });
    expect(state.profile).toEqual({
      name: 'Juniper',
      appearance: look,
      createdAt: '2026-12-14T09:00:00.000Z',
    });
  });

  it('updates name and look but keeps the creation date', () => {
    let state = reducer(createInitialState(), {
      type: 'profile/created',
      name: 'Juniper',
      appearance: look,
      createdAt: '2026-12-14T09:00:00.000Z',
    });
    state = reducer(state, {
      type: 'profile/updated',
      name: 'June',
      appearance: DEFAULT_APPEARANCE,
    });
    expect(state.profile.name).toBe('June');
    expect(state.profile.appearance).toEqual(DEFAULT_APPEARANCE);
    expect(state.profile.createdAt).toBe('2026-12-14T09:00:00.000Z');
  });
});

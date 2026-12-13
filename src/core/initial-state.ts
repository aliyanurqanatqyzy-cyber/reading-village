import { DEFAULT_APPEARANCE } from '../content/characters.js';
import type { GameState } from './types.js';

/** A brand-new game. Always returns a fresh object, so nothing is shared by accident. */
export function createInitialState(): GameState {
  return {
    profile: { name: '', createdAt: null, appearance: { ...DEFAULT_APPEARANCE } },
    progress: { level: 1, xp: 0, coins: 0 },
    books: [],
    readingLog: [],
    world: { position: null, visited: [], metNpcs: [], bookmarks: [] },
    quests: { active: [], claimed: [] },
    notes: [],
    inventory: { owned: [], petAccessory: null, theme: 'theme-paper' },
    achievements: [],
    letters: [],
    rewards: { finishedBooks: [], notesByDay: {} },
    settings: { sound: false, theme: 'day' },
  };
}

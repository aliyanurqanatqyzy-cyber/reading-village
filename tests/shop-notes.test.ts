import { describe, expect, it } from 'vitest';
import { createDemoLibrary } from '../src/content/demo-books.js';
import { questById } from '../src/content/quests.js';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import { newAchievements } from '../src/core/rules/achievements.js';
import { createBook, dayKey } from '../src/core/rules/books.js';
import { questProgress, totalFor } from '../src/core/rules/quests.js';
import type { Action } from '../src/core/actions.js';
import type { GameState, Note } from '../src/core/types.js';
import { migrateSave } from '../src/save/migrations.js';

const NOW = new Date(2026, 11, 16, 20, 0);
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);
const withCoins = (coins: number) => ({
  ...createInitialState(),
  progress: { level: 1, xp: 0, coins },
});

function withBook() {
  const book = createBook(
    { title: 'Heidi', author: 'Spyri', totalPages: 100, color: '#18B892' },
    'b',
    NOW,
  );
  return run(createInitialState(), { type: 'books/added', books: [book] });
}
const note = (id: string, extra: Partial<Note> = {}): Action => ({
  type: 'notes/added',
  note: {
    id,
    bookId: 'b',
    kind: 'note',
    text: 'Lovely mountains.',
    chapter: null,
    page: null,
    createdAt: NOW.toISOString(),
    ...extra,
  },
});

describe('shop', () => {
  it('buys an item once and takes the coins', () => {
    const buy: Action = { type: 'shop/bought', itemId: 'pet-bandana', price: 25 };
    const state = run(withCoins(60), buy, buy);
    expect(state.progress.coins).toBe(35);
    expect(state.inventory.owned).toEqual(['pet-bandana']);
  });

  it('refuses when there are not enough coins', () => {
    const before = withCoins(10);
    expect(run(before, { type: 'shop/bought', itemId: 'pet-crown', price: 60 })).toBe(before);
  });

  it('only equips things the player owns', () => {
    let state = run(withCoins(0), {
      type: 'shop/equipped',
      slot: 'petAccessory',
      itemId: 'pet-crown',
    });
    expect(state.inventory.petAccessory).toBeNull();
    state = run(
      withCoins(60),
      { type: 'shop/bought', itemId: 'pet-crown', price: 60 },
      { type: 'shop/equipped', slot: 'petAccessory', itemId: 'pet-crown' },
    );
    expect(state.inventory.petAccessory).toBe('pet-crown');
  });

  it('always allows the free default theme', () => {
    let state = run(withCoins(0), { type: 'shop/themeChosen', itemId: 'theme-night' });
    expect(state.inventory.theme).toBe('theme-paper');
    state = run(state, { type: 'shop/themeChosen', itemId: 'theme-paper' });
    expect(state.inventory.theme).toBe('theme-paper');
  });
});

describe('notes', () => {
  it('rewards a note with XP and coins', () => {
    const state = run(withBook(), note('n1'));
    expect(state.notes).toHaveLength(1);
    expect(state.progress).toMatchObject({ xp: 15, coins: 3 });
  });

  it('stops rewarding after 10 notes in one day', () => {
    const actions = Array.from({ length: 12 }, (_, i) => note(`n${i}`));
    expect(run(withBook(), ...actions).progress.xp).toBe(150);
  });

  it('ignores notes for unknown books and removes notes with their book', () => {
    expect(run(withBook(), note('x', { bookId: 'nope' })).notes).toEqual([]);
    expect(run(withBook(), note('n1'), { type: 'books/removed', id: 'b' }).notes).toEqual([]);
  });

  it('completes the chapter-three quest only with a new note on chapter 3', () => {
    const quest = questById('wren-chapter')!;
    let state = run(withBook(), note('old', { chapter: '3' }));
    state = run(state, {
      type: 'quests/accepted',
      id: quest.id,
      acceptedAt: NOW.toISOString(),
      baseline: totalFor(quest.goal, state, NOW),
    });
    expect(questProgress(quest, state, NOW).current).toBe(0);
    state = run(state, note('other', { chapter: '4' }), note('new', { chapter: ' 3 ' }));
    expect(questProgress(quest, state, NOW).current).toBe(1);
  });
});

describe('achievements', () => {
  it('are not earned by the demo library', () => {
    const state = run(createInitialState(), { type: 'books/demoAdded', ...createDemoLibrary(NOW) });
    expect(newAchievements(state, NOW)).toEqual([]);
  });

  it('unlock for a first finished book and first note, and are kept once saved', () => {
    let state = run(withBook(), { type: 'books/finished', id: 'b', date: dayKey(NOW) }, note('n1'));
    const fresh = newAchievements(state, NOW);
    expect(fresh).toEqual(['first-book', 'first-note']);
    state = run(
      state,
      { type: 'achievements/unlocked', ids: fresh, at: NOW.toISOString() },
      { type: 'books/removed', id: 'b' },
    );
    expect(state.achievements.map((a) => a.id)).toEqual(['first-book', 'first-note']);
    expect(newAchievements(state, NOW)).toEqual([]);
  });
});

describe('save v3 to v4', () => {
  it('adds empty notes, inventory and badges', () => {
    const state = migrateSave({ schemaVersion: 3, state: { quests: { active: [], claimed: [] } } });
    expect(state.notes).toEqual([]);
    expect(state.inventory).toEqual({ owned: [], petAccessory: null, theme: 'theme-paper' });
    expect(state.achievements).toEqual([]);
  });

  it('drops unknown shop items and accessories the player does not own', () => {
    const state = migrateSave({
      schemaVersion: 4,
      state: {
        inventory: {
          owned: ['pet-bow', 'hacked-item'],
          petAccessory: 'pet-crown',
          theme: 'theme-rainbow',
        },
      },
    });
    expect(state.inventory).toEqual({
      owned: ['pet-bow'],
      petAccessory: null,
      theme: 'theme-paper',
    });
  });
});

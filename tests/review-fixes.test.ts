/**
 * Regression tests for bugs found in code review.
 * Each test is the scenario that used to go wrong.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoLibrary } from '../src/content/demo-books.js';
import { createGameStore } from '../src/core/game-store.js';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import { createBook, dayKey } from '../src/core/rules/books.js';
import type { Action } from '../src/core/actions.js';
import type { GameState } from '../src/core/types.js';
import { migrateSave } from '../src/save/migrations.js';
import { createSaveManager } from '../src/save/save-manager.js';
import { createMemoryStorage } from '../src/save/storage.js';

const NOW = new Date(2026, 11, 16, 20, 0);
const TODAY = dayKey(NOW);
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

function withBook(pages = 100) {
  const book = createBook(
    { title: 'Heidi', author: 'Spyri', totalPages: pages, color: '#18B892' },
    'b',
    NOW,
  );
  return run(createInitialState(), { type: 'books/added', books: [book] });
}
const finish: Action = { type: 'books/finished', id: 'b', date: TODAY };
const edit = (changes: Record<string, unknown>): Action => ({
  type: 'books/updated',
  id: 'b',
  changes,
  date: TODAY,
});
const note = (id: string): Action => ({
  type: 'notes/added',
  note: {
    id,
    bookId: 'b',
    kind: 'note',
    text: 'Hm.',
    chapter: null,
    page: null,
    createdAt: NOW.toISOString(),
  },
});

describe('finish reward', () => {
  it('is paid once per book, even if the book is moved back to reading and finished again', () => {
    const state = run(
      withBook(),
      finish,
      edit({ status: 'reading' }),
      finish,
      edit({ status: 'reading' }),
      finish,
    );
    expect(state.progress).toMatchObject({ xp: 150, coins: 40 });
  });

  it('is never paid for demo books that start out finished', () => {
    let state = run(createInitialState(), { type: 'books/demoAdded', ...createDemoLibrary(NOW) });
    state = run(state, {
      type: 'books/updated',
      id: 'demo-treasure',
      changes: { status: 'reading' },
      date: TODAY,
    });
    state = run(state, { type: 'books/finished', id: 'demo-treasure', date: TODAY });
    expect(state.progress.xp).toBe(0);
  });
});

describe('finishing through the edit form', () => {
  it('moves the bookmark to the end, sets the date and pays the reward', () => {
    const state = run(withBook(), edit({ status: 'finished' }));
    expect(state.books[0]).toMatchObject({
      status: 'finished',
      currentPage: 100,
      finishedAt: TODAY,
    });
    expect(state.progress.xp).toBe(150);
  });

  it('finishes a reading book whose new page count it has already passed', () => {
    const state = run(
      withBook(300),
      { type: 'pages/logged', entryId: 'e', bookId: 'b', pages: 180, minutes: 0, date: TODAY },
      edit({ totalPages: 150 }),
    );
    expect(state.books[0]).toMatchObject({
      status: 'finished',
      currentPage: 150,
      finishedAt: TODAY,
    });
  });
});

describe('note rewards', () => {
  it('cannot be farmed by deleting notes', () => {
    let state = withBook();
    for (let i = 0; i < 15; i++)
      state = run(state, note(`n${i}`), { type: 'notes/removed', id: `n${i}` });
    expect(state.progress.xp).toBe(150); // 10 rewarded notes, not 15
    expect(state.notes).toEqual([]);
  });
});

describe('minutes', () => {
  it('are capped at a day per entry', () => {
    const state = run(withBook(), {
      type: 'pages/logged',
      entryId: 'e',
      bookId: 'b',
      pages: 1,
      minutes: 100_000,
      date: TODAY,
    });
    expect(state.readingLog[0]?.minutes).toBe(1440);
  });
});

describe('clearing demo books', () => {
  it('also removes their notes and unlinks letters', () => {
    let state = run(createInitialState(), { type: 'books/demoAdded', ...createDemoLibrary(NOW) });
    state = run(
      state,
      {
        type: 'notes/added',
        note: {
          id: 'n',
          bookId: 'demo-willows',
          kind: 'note',
          text: 'Ratty!',
          chapter: null,
          page: null,
          createdAt: NOW.toISOString(),
        },
      },
      {
        type: 'letters/written',
        letter: {
          id: 'l',
          bookId: 'demo-willows',
          paper: 'kraft',
          text: 'Dear me',
          createdAt: NOW.toISOString(),
        },
      },
      { type: 'books/demoCleared' },
    );
    expect(state.notes).toEqual([]);
    expect(state.letters[0]?.bookId).toBeNull();
  });
});

describe('save v5 to v6', () => {
  it('counts books that are already finished as rewarded', () => {
    const state = migrateSave({
      schemaVersion: 5,
      state: {
        books: [{ id: 'old', title: 'Emma', status: 'finished', totalPages: 10, currentPage: 10 }],
      },
    });
    expect(state.rewards.finishedBooks).toEqual(['old']);
    const again = run(
      state,
      { type: 'books/updated', id: 'old', changes: { status: 'reading' }, date: TODAY },
      { type: 'books/finished', id: 'old', date: TODAY },
    );
    expect(again.progress.xp).toBe(0);
  });
});

describe('save manager after a failed write', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('keeps the changes unsaved and writes them on the next flush', async () => {
    const storage = createMemoryStorage();
    const write = vi.spyOn(storage, 'write').mockRejectedValueOnce(new Error('quota'));
    const store = createGameStore();
    const onError = vi.fn();
    const saves = createSaveManager({ store, storage, delayMs: 10, onError });

    store.dispatch({ type: 'world/placeVisited', placeId: 'cabin' });
    await vi.advanceTimersByTimeAsync(20);
    expect(onError).toHaveBeenCalledTimes(1);

    await saves.flush(); // e.g. the tab is closing
    expect(write).toHaveBeenCalledTimes(2);
    expect(await storage.read()).toMatchObject({ state: { world: { visited: ['cabin'] } } });
  });
});

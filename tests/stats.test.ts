import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import { createBook } from '../src/core/rules/books.js';
import { booksPerMonth, pagesPerWeek, readingCalendar } from '../src/core/rules/stats.js';
import type { GameState, ReadingEntry } from '../src/core/types.js';
import { migrateSave } from '../src/save/migrations.js';

const NOW = new Date(2026, 11, 16, 20, 0); // Wednesday 16 Dec 2026
const entry = (date: string, pages: number): ReadingEntry => ({
  id: `${date}-${pages}`,
  bookId: 'b',
  date,
  pages,
  minutes: 0,
});

function stateWith(log: ReadingEntry[], finished: string[] = []): GameState {
  const books = finished.map((date, i) => ({
    ...createBook({ title: `B${i}`, author: 'A', totalPages: 10, color: '#3D7BF0' }, `b${i}`, NOW),
    status: 'finished' as const,
    finishedAt: date,
  }));
  return { ...createInitialState(), books, readingLog: log };
}

describe('books per month', () => {
  it('counts finished books in each of the last 12 months, oldest first', () => {
    const bars = booksPerMonth(
      stateWith([], ['2026-12-02', '2026-12-10', '2026-11-30', '2025-12-31']),
      NOW,
    );
    expect(bars).toHaveLength(12);
    expect(bars.at(-1)).toMatchObject({ label: 'Dec', value: 2 });
    expect(bars.at(-2)).toMatchObject({ label: 'Nov', value: 1 });
    expect(bars[0]).toMatchObject({ label: 'Jan', value: 0 }); // December 2025 is outside the window
  });
});

describe('pages per week', () => {
  it('sums each Monday-to-Sunday week', () => {
    const bars = pagesPerWeek(
      stateWith([entry('2026-12-14', 10), entry('2026-12-16', 5), entry('2026-12-13', 7)]),
      NOW,
      2,
    );
    expect(bars.map((b) => b.value)).toEqual([7, 15]);
    expect(bars[1]?.longLabel).toBe('Week of 14 Dec');
  });
});

describe('reading calendar', () => {
  it('has a column per week starting on Monday, with colour levels', () => {
    const weeks = readingCalendar(
      stateWith([entry('2026-12-14', 60), entry('2026-12-15', 3)]),
      NOW,
      2,
    );
    expect(weeks).toHaveLength(2);
    const thisWeek = weeks[1]!;
    expect(thisWeek[0]).toMatchObject({ date: '2026-12-14', level: 4 });
    expect(thisWeek[1]).toMatchObject({ date: '2026-12-15', level: 1 });
    expect(thisWeek[6]).toMatchObject({ date: '2026-12-20', isFuture: true });
  });
});

describe('letters and bookmarks', () => {
  it('saves a letter once and removes it', () => {
    const letter = {
      id: 'l1',
      bookId: null,
      paper: 'kraft',
      text: 'Dear me…',
      createdAt: NOW.toISOString(),
    };
    let state = reducer(createInitialState(), { type: 'letters/written', letter });
    state = reducer(state, { type: 'letters/written', letter });
    expect(state.letters).toHaveLength(1);
    expect(reducer(state, { type: 'letters/removed', id: 'l1' }).letters).toEqual([]);
  });

  it('rewards each bookmark once', () => {
    let state = reducer(createInitialState(), {
      type: 'world/bookmarkFound',
      id: 'bookmark-beach',
    });
    state = reducer(state, { type: 'world/bookmarkFound', id: 'bookmark-beach' });
    expect(state.world.bookmarks).toEqual(['bookmark-beach']);
    expect(state.progress).toMatchObject({ xp: 25, coins: 10 });
  });

  it('upgrades a v4 save with no letters and no bookmarks yet', () => {
    const state = migrateSave({ schemaVersion: 4, state: { world: { visited: ['cabin'] } } });
    expect(state.world).toMatchObject({ visited: ['cabin'], bookmarks: [] });
    expect(state.letters).toEqual([]);
  });

  it('cleans letters in a v5 save', () => {
    const state = migrateSave({
      schemaVersion: 5,
      state: {
        letters: [
          { id: 'x', text: 'hi', paper: 'glitter' },
          { id: 'y', text: '  ' },
        ],
        world: {},
      },
    });
    expect(state.letters).toEqual([
      {
        id: 'x',
        bookId: null,
        paper: 'cream-lined',
        text: 'hi',
        createdAt: new Date(0).toISOString(),
      },
    ]);
  });
});

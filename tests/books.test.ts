import { describe, expect, it } from 'vitest';
import { createDemoLibrary } from '../src/content/demo-books.js';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import {
  createBook,
  dayKey,
  filterBooks,
  progressOf,
  sanitizeBook,
  validateBookInput,
} from '../src/core/rules/books.js';
import type { Action } from '../src/core/actions.js';
import type { GameState } from '../src/core/types.js';

const NOW = new Date(2026, 11, 14, 21, 30);
const TODAY = dayKey(NOW);

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

function withBook(pages = 100) {
  const book = createBook(
    { title: 'Heidi', author: 'Johanna Spyri', totalPages: pages, color: '#18B892' },
    'b1',
    NOW,
  );
  return run(createInitialState(), { type: 'books/added', books: [book] });
}

const log = (pages: number, bookId = 'b1', entryId = `e${pages}`): Action => ({
  type: 'pages/logged',
  entryId,
  bookId,
  pages,
  minutes: 10,
  date: TODAY,
});

describe('book rules', () => {
  it('uses the local day, not UTC', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('validates the add-book form', () => {
    expect(validateBookInput({ title: ' ', author: '', totalPages: 0 })).toEqual({
      title: expect.any(String),
      author: expect.any(String),
      totalPages: expect.any(String),
    });
    expect(validateBookInput({ title: 'Heidi', author: 'Spyri', totalPages: 240 })).toEqual({});
  });

  it('searches title and author, and filters by status', () => {
    const { books } = createDemoLibrary(NOW);
    expect(filterBooks(books, 'burnett', 'all').map((b) => b.id)).toEqual([
      'demo-princess',
      'demo-garden',
    ]);
    expect(filterBooks(books, 'burnett', 'finished').map((b) => b.id)).toEqual(['demo-princess']);
    expect(filterBooks(books, '', 'reading').map((b) => b.id)).toEqual(['demo-willows']);
  });

  it('repairs or rejects broken books from a save', () => {
    expect(sanitizeBook({ id: 'x' })).toBeNull();
    const book = sanitizeBook({
      id: 'x',
      title: 'Heidi',
      totalPages: 50,
      currentPage: 999,
      rating: 9,
      color: 'red',
    });
    expect(book).toMatchObject({ currentPage: 50, rating: null, status: 'want', color: '#CC3374' });
  });

  it('updates old cover colours to their more readable versions', () => {
    expect(sanitizeBook({ id: 'x', title: 'Heidi', color: '#3D7BF0' })?.color).toBe('#2F6BE0');
    expect(sanitizeBook({ id: 'y', title: 'Emma', color: '#F2453D' })?.color).toBe('#C8342D');
  });
});

describe('reading a book', () => {
  it('starts a book from the want-to-read list', () => {
    const state = run(withBook(), { type: 'books/started', id: 'b1' });
    expect(state.books[0]!.status).toBe('reading');
  });

  it('logs pages, moves the bookmark and writes the reading log', () => {
    const state = run(withBook(), log(30));
    expect(state.books[0]).toMatchObject({ currentPage: 30, status: 'reading' });
    expect(state.readingLog).toEqual([
      { id: 'e30', bookId: 'b1', date: TODAY, pages: 30, minutes: 10 },
    ]);
    expect(progressOf(state.books[0]!)).toBeCloseTo(0.3);
  });

  it('never logs more pages than are left, and finishes the book on the last page', () => {
    const state = run(withBook(100), log(80), log(50, 'b1', 'e-last'));
    expect(state.books[0]).toMatchObject({
      currentPage: 100,
      status: 'finished',
      finishedAt: TODAY,
    });
    expect(state.readingLog.map((e) => e.pages)).toEqual([80, 20]);
  });

  it('ignores pages for a finished or unknown book', () => {
    const finished = run(withBook(), { type: 'books/finished', id: 'b1', date: TODAY });
    expect(run(finished, log(5))).toBe(finished);
    expect(run(finished, log(5, 'nope'))).toBe(finished);
  });

  it('rates a book and keeps ratings optional', () => {
    let state = run(withBook(), { type: 'books/rated', id: 'b1', rating: 4 });
    expect(state.books[0]!.rating).toBe(4);
    state = run(state, { type: 'books/rated', id: 'b1', rating: null });
    expect(state.books[0]!.rating).toBeNull();
  });

  it('keeps the bookmark inside the book when the page count is edited', () => {
    const state = run(withBook(100), log(90), {
      type: 'books/updated',
      id: 'b1',
      changes: { totalPages: 60 },
      date: TODAY,
    });
    expect(state.books[0]).toMatchObject({ totalPages: 60, currentPage: 60 });
  });

  it('removes a book together with its reading log', () => {
    const state = run(withBook(), log(10), { type: 'books/removed', id: 'b1' });
    expect(state.books).toEqual([]);
    expect(state.readingLog).toEqual([]);
  });
});

describe('demo library', () => {
  const demo = createDemoLibrary(NOW);

  it('is consistent: logged pages match each bookmark', () => {
    for (const book of demo.books) {
      const logged = demo.entries
        .filter((e) => e.bookId === book.id)
        .reduce((sum, e) => sum + e.pages, 0);
      expect(logged, book.title).toBe(book.currentPage);
    }
  });

  it('is added once and cleared without touching my own books', () => {
    const mine = createBook(
      { title: 'My book', author: 'Me', totalPages: 10, color: '#3D7BF0' },
      'mine',
      NOW,
    );
    let state = run(
      createInitialState(),
      { type: 'books/added', books: [mine] },
      { type: 'books/demoAdded', ...demo },
      { type: 'books/demoAdded', ...demo },
      log(3, 'mine', 'm1'),
    );
    expect(state.books).toHaveLength(7);
    state = run(state, { type: 'books/demoCleared' });
    expect(state.books.map((b) => b.id)).toEqual(['mine']);
    expect(state.readingLog.map((e) => e.bookId)).toEqual(['mine']);
  });
});

describe('demo dates', () => {
  it('adds every demo book before it was finished', () => {
    for (const book of createDemoLibrary(NOW).books) {
      if (book.finishedAt)
        expect(dayKey(new Date(book.addedAt)) <= book.finishedAt, book.title).toBe(true);
    }
  });
});

import type { Action } from './actions.js';
import { createInitialState } from './initial-state.js';
import { clampPages } from './rules/books.js';
import type { Book, GameState } from './types.js';

/** Applies a change to one book; returns the same state if the book does not exist. */
function updateBook(state: GameState, id: string, change: (book: Book) => Book): GameState {
  const index = state.books.findIndex((b) => b.id === id);
  const book = state.books[index];
  if (!book) return state;
  const books = state.books.slice();
  books[index] = change(book);
  return { ...state, books };
}

/**
 * Pure function: old state + action -> new state.
 * It never changes the old state; it returns a new object when something changes,
 * and the same object when nothing does (so listeners can skip work).
 */
export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'game/loaded':
      return action.state;

    case 'game/reset':
      return createInitialState();

    case 'profile/created':
      return {
        ...state,
        profile: {
          name: action.name,
          appearance: { ...action.appearance },
          createdAt: action.createdAt,
        },
      };

    case 'profile/updated':
      return {
        ...state,
        profile: { ...state.profile, name: action.name, appearance: { ...action.appearance } },
      };

    case 'books/added': {
      const known = new Set(state.books.map((b) => b.id));
      const fresh = action.books.filter((b) => !known.has(b.id));
      return fresh.length ? { ...state, books: [...state.books, ...fresh] } : state;
    }

    case 'books/updated':
      return updateBook(state, action.id, (book) => {
        const next = { ...book, ...action.changes };
        next.totalPages = clampPages(next.totalPages) || 1;
        next.currentPage = Math.min(next.currentPage, next.totalPages);
        if (next.status !== 'finished') next.finishedAt = null;
        return next;
      });

    case 'books/removed':
      return {
        ...state,
        books: state.books.filter((b) => b.id !== action.id),
        // Forget its reading log too, so stats stay honest
        readingLog: state.readingLog.filter((e) => e.bookId !== action.id),
      };

    case 'books/started':
      return updateBook(state, action.id, (book) =>
        book.status === 'want' ? { ...book, status: 'reading' } : book,
      );

    case 'books/finished':
      return updateBook(state, action.id, (book) => ({
        ...book,
        status: 'finished',
        currentPage: book.totalPages,
        finishedAt: book.finishedAt ?? action.date,
      }));

    case 'books/rated':
      return updateBook(state, action.id, (book) => ({ ...book, rating: action.rating }));

    case 'books/demoAdded': {
      const known = new Set(state.books.map((b) => b.id));
      const books = action.books.filter((b) => !known.has(b.id));
      if (!books.length) return state;
      const added = new Set(books.map((b) => b.id));
      const entries = action.entries.filter((e) => added.has(e.bookId));
      return {
        ...state,
        books: [...state.books, ...books],
        readingLog: [...state.readingLog, ...entries],
      };
    }

    case 'books/demoCleared': {
      const demoIds = new Set(state.books.filter((b) => b.isDemo).map((b) => b.id));
      if (!demoIds.size) return state;
      return {
        ...state,
        books: state.books.filter((b) => !demoIds.has(b.id)),
        readingLog: state.readingLog.filter((e) => !demoIds.has(e.bookId)),
      };
    }

    case 'pages/logged': {
      const book = state.books.find((b) => b.id === action.bookId);
      if (!book || book.status === 'finished') return state;
      // Never count more pages than are left in the book
      const pages = Math.min(clampPages(action.pages), book.totalPages - book.currentPage);
      if (pages <= 0 && action.minutes <= 0) return state;
      const currentPage = book.currentPage + pages;
      const done = currentPage >= book.totalPages;
      const next = updateBook(state, book.id, (b) => ({
        ...b,
        currentPage,
        status: done ? 'finished' : 'reading',
        finishedAt: done ? action.date : b.finishedAt,
      }));
      const entry = {
        id: action.entryId,
        bookId: book.id,
        date: action.date,
        pages,
        minutes: Math.max(0, Math.round(action.minutes)),
      };
      return { ...next, readingLog: [...next.readingLog, entry] };
    }

    case 'world/playerMoved': {
      const { x, y } = action.position;
      const current = state.world.position;
      if (current && current.x === x && current.y === y) return state;
      return { ...state, world: { ...state.world, position: { x, y } } };
    }

    case 'world/placeVisited': {
      if (state.world.visited.includes(action.placeId)) return state;
      return {
        ...state,
        world: { ...state.world, visited: [...state.world.visited, action.placeId] },
      };
    }

    case 'settings/updated':
      return { ...state, settings: { ...state.settings, ...action.changes } };
  }
}

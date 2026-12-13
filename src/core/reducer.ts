import type { Action } from './actions.js';
import { createInitialState } from './initial-state.js';
import { MAX_MINUTES_PER_ENTRY, clampPages, dayKey } from './rules/books.js';
import { REWARDS, addReward } from './rules/xp.js';
import { DEMO_PREFINISHED } from '../content/demo-books.js';
import type { Book, GameState } from './types.js';

/** Gives the finish-a-book reward when a book has just moved to the shelf. */
function rewardFinish(before: GameState, after: GameState, id: string): GameState {
  const was = before.books.find((b) => b.id === id)?.status;
  const now = after.books.find((b) => b.id === id)?.status;
  if (was === 'finished' || now !== 'finished') return after;
  // Once per book, ever, and never for demo books that start out finished
  if (after.rewards.finishedBooks.includes(id) || DEMO_PREFINISHED.has(id)) return after;
  return {
    ...after,
    progress: addReward(after.progress, REWARDS.finishBook.xp, REWARDS.finishBook.coins),
    rewards: { ...after.rewards, finishedBooks: [...after.rewards.finishedBooks, id] },
  };
}

/** Moves a book to the shelf: last page, today's date (if it had none). */
function finish(book: Book, date: string): Book {
  return {
    ...book,
    status: 'finished',
    currentPage: book.totalPages,
    finishedAt: book.finishedAt ?? date,
  };
}

/** The books that are not on the shelf yet (ids already present are skipped). */
function unknownBooks(state: GameState, books: readonly Book[]): Book[] {
  const known = new Set(state.books.map((b) => b.id));
  return books.filter((b) => !known.has(b.id));
}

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
      const fresh = unknownBooks(state, action.books);
      return fresh.length ? { ...state, books: [...state.books, ...fresh] } : state;
    }

    case 'books/updated': {
      const next = updateBook(state, action.id, (book) => {
        const edited = { ...book, ...action.changes };
        edited.totalPages = clampPages(edited.totalPages) || 1;
        edited.currentPage = Math.min(edited.currentPage, edited.totalPages);
        // Marked finished, or a reading book whose new length it has already reached
        const done =
          edited.status === 'finished' ||
          (edited.status === 'reading' &&
            edited.currentPage >= edited.totalPages &&
            edited.currentPage > 0);
        if (done) return finish(edited, action.date);
        return { ...edited, finishedAt: null };
      });
      return rewardFinish(state, next, action.id);
    }

    case 'books/removed':
      return {
        ...state,
        books: state.books.filter((b) => b.id !== action.id),
        // Forget its reading log and notes too, so stats stay honest
        readingLog: state.readingLog.filter((e) => e.bookId !== action.id),
        notes: state.notes.filter((n) => n.bookId !== action.id),
      };

    case 'books/started':
      return updateBook(state, action.id, (book) =>
        book.status === 'want' ? { ...book, status: 'reading' } : book,
      );

    case 'books/finished': {
      const next = updateBook(state, action.id, (book) => finish(book, action.date));
      return rewardFinish(state, next, action.id);
    }

    case 'books/rated':
      return updateBook(state, action.id, (book) => ({ ...book, rating: action.rating }));

    case 'books/demoAdded': {
      const books = unknownBooks(state, action.books);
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
        notes: state.notes.filter((n) => !demoIds.has(n.bookId)),
        letters: state.letters.map((l) =>
          l.bookId && demoIds.has(l.bookId) ? { ...l, bookId: null } : l,
        ),
      };
    }

    case 'pages/logged': {
      const book = state.books.find((b) => b.id === action.bookId);
      if (!book || book.status === 'finished') return state;
      // Never count more pages than are left in the book
      const pages = Math.min(clampPages(action.pages), book.totalPages - book.currentPage);
      const minutes = clampPages(action.minutes, MAX_MINUTES_PER_ENTRY);
      if (pages <= 0 && minutes <= 0) return state;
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
        minutes,
      };
      const withLog = {
        ...next,
        readingLog: [...next.readingLog, entry],
        progress: addReward(next.progress, pages * REWARDS.xpPerPage),
      };
      return rewardFinish(state, withLog, book.id);
    }

    case 'quests/accepted':
      if (state.quests.active.some((q) => q.id === action.id)) return state;
      return {
        ...state,
        quests: {
          ...state.quests,
          active: [
            ...state.quests.active,
            { id: action.id, acceptedAt: action.acceptedAt, baseline: action.baseline },
          ],
        },
      };

    case 'quests/claimed': {
      const already = state.quests.claimed.some(
        (q) => q.id === action.id && q.period === action.period,
      );
      if (already) return state;
      return {
        ...state,
        progress: addReward(state.progress, action.xp, action.coins),
        quests: {
          active: state.quests.active.filter((q) => q.id !== action.id),
          claimed: [
            ...state.quests.claimed,
            { id: action.id, period: action.period, claimedAt: action.claimedAt },
          ],
        },
      };
    }

    case 'shop/bought': {
      const { owned } = state.inventory;
      if (owned.includes(action.itemId) || action.price < 0 || state.progress.coins < action.price)
        return state;
      return {
        ...state,
        progress: { ...state.progress, coins: state.progress.coins - action.price },
        inventory: { ...state.inventory, owned: [...owned, action.itemId] },
      };
    }

    case 'shop/equipped':
      if (action.itemId && !state.inventory.owned.includes(action.itemId)) return state;
      return { ...state, inventory: { ...state.inventory, [action.slot]: action.itemId } };

    case 'shop/themeChosen':
      if (action.itemId !== 'theme-paper' && !state.inventory.owned.includes(action.itemId))
        return state;
      return { ...state, inventory: { ...state.inventory, theme: action.itemId } };

    case 'notes/added': {
      if (!state.books.some((b) => b.id === action.note.bookId)) return state;
      // Notes earn a reward, up to a daily limit so the reward stays meaningful
      // Counted in the reward ledger, so deleting a note does not free a reward slot
      const today = dayKey(new Date(action.note.createdAt));
      const rewardedToday = state.rewards.notesByDay[today] ?? 0;
      const notes = [...state.notes, action.note];
      if (rewardedToday >= REWARDS.notesPerDay) return { ...state, notes };
      return {
        ...state,
        notes,
        progress: addReward(state.progress, REWARDS.note.xp, REWARDS.note.coins),
        rewards: {
          ...state.rewards,
          notesByDay: { ...state.rewards.notesByDay, [today]: rewardedToday + 1 },
        },
      };
    }

    case 'notes/removed':
      return { ...state, notes: state.notes.filter((n) => n.id !== action.id) };

    case 'achievements/unlocked': {
      const known = new Set(state.achievements.map((a) => a.id));
      const fresh = action.ids.filter((id) => !known.has(id));
      if (!fresh.length) return state;
      return {
        ...state,
        achievements: [
          ...state.achievements,
          ...fresh.map((id) => ({ id, unlockedAt: action.at })),
        ],
      };
    }

    case 'letters/written':
      if (state.letters.some((l) => l.id === action.letter.id)) return state;
      return { ...state, letters: [...state.letters, action.letter] };

    case 'letters/removed':
      return { ...state, letters: state.letters.filter((l) => l.id !== action.id) };

    case 'world/bookmarkFound':
      if (state.world.bookmarks.includes(action.id)) return state;
      return {
        ...state,
        progress: addReward(state.progress, 25, 10),
        world: { ...state.world, bookmarks: [...state.world.bookmarks, action.id] },
      };

    case 'npcs/met':
      if (state.world.metNpcs.includes(action.id)) return state;
      return { ...state, world: { ...state.world, metNpcs: [...state.world.metNpcs, action.id] } };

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

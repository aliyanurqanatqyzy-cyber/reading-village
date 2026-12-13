import { createBook, dayKey } from '../core/rules/books.js';
import type { Book, ReadingEntry } from '../core/types.js';

/**
 * Demo library so a new village is not empty. All are public-domain classics
 * (first published before 1929). Ids are fixed, so adding them twice does nothing.
 */
const DEMO = [
  {
    id: 'demo-willows',
    title: 'The Wind in the Willows',
    author: 'Kenneth Grahame',
    pages: 260,
    color: '#18B892',
  },
  {
    id: 'demo-princess',
    title: 'A Little Princess',
    author: 'Frances Hodgson Burnett',
    pages: 240,
    color: '#CC3374',
  },
  {
    id: 'demo-treasure',
    title: 'Treasure Island',
    author: 'Robert Louis Stevenson',
    pages: 290,
    color: '#2A3550',
  },
  {
    id: 'demo-anne',
    title: 'Anne of Green Gables',
    author: 'L. M. Montgomery',
    pages: 320,
    color: '#FF8A3D',
  },
  {
    id: 'demo-garden',
    title: 'The Secret Garden',
    author: 'Frances Hodgson Burnett',
    pages: 280,
    color: '#6C5CE7',
  },
  {
    id: 'demo-eighty',
    title: 'Around the World in Eighty Days',
    author: 'Jules Verne',
    pages: 250,
    color: '#2F6BE0',
  },
] as const;

export const DEMO_BOOK_IDS: readonly string[] = DEMO.map((b) => b.id);

/** Demo books that start out already finished. Finishing them earns nothing. */
export const DEMO_PREFINISHED: ReadonlySet<string> = new Set(['demo-treasure', 'demo-princess']);

/** The made-up reading history that comes with the demo, as opposed to reading the player logs. */
export const isDemoEntry = (entry: { id: string }) => entry.id.startsWith('demo-log-');

const daysAgo = (now: Date, days: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return d;
};

export function createDemoLibrary(now: Date): { books: Book[]; entries: ReadingEntry[] } {
  // Added to the list six weeks ago, before any of them were read
  const addedOn = daysAgo(now, 42);
  const books = DEMO.map((d) =>
    createBook(
      { title: d.title, author: d.author, totalPages: d.pages, color: d.color },
      d.id,
      addedOn,
      true,
    ),
  );
  const byId = new Map(books.map((b) => [b.id, b]));
  const entries: ReadingEntry[] = [];
  const log = (bookId: string, ago: number, pages: number, minutes: number) =>
    entries.push({
      id: `demo-log-${entries.length}`,
      bookId,
      date: dayKey(daysAgo(now, ago)),
      pages,
      minutes,
    });

  // Two finished books, read over the last month
  for (const [id, days, rating] of [
    ['demo-treasure', 30, 4],
    ['demo-princess', 12, 5],
  ] as const) {
    const book = byId.get(id);
    if (!book) continue;
    const parts = 4;
    for (let i = 0; i < parts; i++)
      log(id, days + parts - 1 - i, Math.round(book.totalPages / parts), 35);
    const done = entries.filter((e) => e.bookId === id).reduce((sum, e) => sum + e.pages, 0);
    entries[entries.length - 1]!.pages += book.totalPages - done; // make the pages add up exactly
    Object.assign(book, {
      status: 'finished',
      currentPage: book.totalPages,
      finishedAt: dayKey(daysAgo(now, days)),
      rating,
    });
  }

  // One book in progress, read on each of the last four days
  const willows = byId.get('demo-willows');
  if (willows) {
    for (const [ago, pages] of [
      [3, 22],
      [2, 18],
      [1, 25],
      [0, 23],
    ] as const) {
      log(willows.id, ago, pages, 30);
    }
    Object.assign(willows, { status: 'reading', currentPage: 88 });
  }

  return { books, entries };
}

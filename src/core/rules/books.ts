import type { Book, BookStatus, ReadingEntry } from '../types.js';

export const BOOK_STATUSES: ReadonlyArray<{ id: BookStatus; name: string }> = [
  { id: 'want', name: 'Want to read' },
  { id: 'reading', name: 'Reading' },
  { id: 'finished', name: 'Finished' },
];

/** Cover colours to choose from when adding a book. */
export const COVER_COLORS: readonly string[] = [
  '#CC3374',
  '#2F6BE0',
  '#FF8A3D',
  '#18B892',
  '#6C5CE7',
  '#C8342D',
  '#FFC933',
  '#2A3550',
];

/** Older, less readable cover colours and their replacements, for saves made before the change. */
const LEGACY_COVERS: Readonly<Record<string, string>> = {
  '#E84A8A': '#CC3374',
  '#3D7BF0': '#2F6BE0',
  '#F2453D': '#C8342D',
};

/** A valid cover colour: known ones stay, old ones are updated, anything else gets the first colour. */
export function coverColor(value: unknown): string {
  if (typeof value === 'string' && COVER_COLORS.includes(value)) return value;
  if (typeof value === 'string' && LEGACY_COVERS[value]) return LEGACY_COVERS[value] as string;
  return COVER_COLORS[0] ?? '#CC3374';
}

export const MAX_TITLE_LENGTH = 120;
export const MAX_AUTHOR_LENGTH = 80;
export const MAX_PAGES = 5000;
/** One reading session can be at most a whole day. */
export const MAX_MINUTES_PER_ENTRY = 24 * 60;
/** The log forms accept up to ten hours at a time. */
export const MAX_MINUTES_IN_FORM = 600;

export interface BookInput {
  title: string;
  author: string;
  totalPages: number;
  color: string;
  status?: BookStatus;
}

/** Local calendar day as YYYY-MM-DD (not UTC, so late-evening reading counts for today). */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function clampPages(value: number, max = MAX_PAGES): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.round(value), 0), max);
}

/** Checks the add/edit form. Returns a message per field that is wrong. */
export function validateBookInput(
  input: Partial<BookInput>,
): Partial<Record<keyof BookInput, string>> {
  const errors: Partial<Record<keyof BookInput, string>> = {};
  if (!input.title?.trim()) errors.title = 'Add the title of the book.';
  if (!input.author?.trim()) errors.author = 'Add the author, or write "Unknown".';
  const pages = input.totalPages ?? NaN;
  if (!Number.isInteger(pages) || pages < 1 || pages > MAX_PAGES) {
    errors.totalPages = `Pages must be a whole number from 1 to ${MAX_PAGES}.`;
  }
  return errors;
}

export function createBook(input: BookInput, id: string, now: Date, isDemo = false): Book {
  return {
    id,
    title: input.title.trim().slice(0, MAX_TITLE_LENGTH),
    author: input.author.trim().slice(0, MAX_AUTHOR_LENGTH),
    status: input.status ?? 'want',
    totalPages: clampPages(input.totalPages) || 1,
    currentPage: 0,
    color: coverColor(input.color),
    addedAt: now.toISOString(),
    finishedAt: null,
    rating: null,
    isDemo,
  };
}

/** How far through the book, from 0 to 1. */
export function progressOf(book: Book): number {
  return book.totalPages > 0 ? Math.min(book.currentPage / book.totalPages, 1) : 0;
}

export function pagesLeft(book: Book): number {
  return Math.max(book.totalPages - book.currentPage, 0);
}

/** Case-insensitive search in title and author, plus an optional status filter. */
export function filterBooks(
  books: readonly Book[],
  query: string,
  status: BookStatus | 'all',
): Book[] {
  const q = query.trim().toLowerCase();
  return books.filter(
    (b) =>
      (status === 'all' || b.status === status) &&
      (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)),
  );
}

const isString = (v: unknown): v is string => typeof v === 'string';
const isDayKey = (v: unknown): v is string => isString(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Turns unknown data (from a save) into a valid book, or null if it cannot be one. */
export function sanitizeBook(raw: unknown): Book | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v = raw as Record<string, unknown>;
  if (!isString(v.id) || !isString(v.title) || !v.title.trim()) return null;
  const totalPages = clampPages(Number(v.totalPages)) || 1;
  const status: BookStatus = v.status === 'reading' || v.status === 'finished' ? v.status : 'want';
  const rating = Number(v.rating);
  return {
    id: v.id,
    title: v.title.slice(0, MAX_TITLE_LENGTH),
    author: isString(v.author) ? v.author.slice(0, MAX_AUTHOR_LENGTH) : '',
    status,
    totalPages,
    currentPage: Math.min(clampPages(Number(v.currentPage)), totalPages),
    color: coverColor(v.color),
    addedAt: isString(v.addedAt) ? v.addedAt : new Date(0).toISOString(),
    finishedAt: isString(v.finishedAt) ? v.finishedAt : null,
    rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
    isDemo: v.isDemo === true,
  };
}

export function sanitizeEntry(raw: unknown): ReadingEntry | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const v = raw as Record<string, unknown>;
  if (!isString(v.id) || !isString(v.bookId) || !isDayKey(v.date)) return null;
  const pages = clampPages(Number(v.pages));
  const minutes = clampPages(Number(v.minutes), MAX_MINUTES_PER_ENTRY);
  if (pages === 0 && minutes === 0) return null;
  return { id: v.id, bookId: v.bookId, date: v.date, pages, minutes };
}

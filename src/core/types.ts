/** The whole saved game. Everything the player owns or has done lives here. */

export interface Point {
  x: number;
  y: number;
}

export type BookStatus = 'want' | 'reading' | 'finished';

export interface Book {
  id: string;
  title: string;
  author: string;
  status: BookStatus;
  totalPages: number;
  currentPage: number;
  /** Cover colour as #rrggbb. */
  color: string;
  addedAt: string;
  finishedAt: string | null;
  rating: number | null;
  /** Demo books can be removed in one click. */
  isDemo: boolean;
}

export interface ReadingEntry {
  id: string;
  bookId: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  pages: number;
  minutes: number;
}

export interface Profile {
  name: string;
  createdAt: string | null;
}

export interface Progress {
  level: number;
  xp: number;
  coins: number;
}

export interface WorldState {
  /** Where the player stood when the game was last saved. */
  position: Point | null;
  visited: string[];
}

export interface Settings {
  sound: boolean;
  theme: 'day' | 'night';
}

export interface GameState {
  profile: Profile;
  progress: Progress;
  books: Book[];
  readingLog: ReadingEntry[];
  world: WorldState;
  settings: Settings;
}

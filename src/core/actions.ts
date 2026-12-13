import type {
  Appearance,
  Book,
  GameState,
  Letter,
  Note,
  Point,
  ReadingEntry,
  Settings,
} from './types.js';

/** Fields of a book the player may edit. */
export type BookChanges = Partial<
  Pick<Book, 'title' | 'author' | 'totalPages' | 'color' | 'status'>
>;

/**
 * Every change to the game state is described by one of these actions.
 * The `type` names read like events: "this happened".
 */
export type Action =
  | { type: 'game/loaded'; state: GameState }
  | { type: 'game/reset' }
  | { type: 'profile/created'; name: string; appearance: Appearance; createdAt: string }
  | { type: 'profile/updated'; name: string; appearance: Appearance }
  | { type: 'books/added'; books: Book[] }
  | { type: 'books/updated'; id: string; changes: BookChanges; date: string }
  | { type: 'books/removed'; id: string }
  | { type: 'books/started'; id: string }
  | { type: 'books/finished'; id: string; date: string }
  | { type: 'books/rated'; id: string; rating: number | null }
  | { type: 'books/demoAdded'; books: Book[]; entries: ReadingEntry[] }
  | { type: 'books/demoCleared' }
  | {
      type: 'pages/logged';
      entryId: string;
      bookId: string;
      pages: number;
      minutes: number;
      date: string;
    }
  | { type: 'quests/accepted'; id: string; acceptedAt: string; baseline: number }
  | {
      type: 'quests/claimed';
      id: string;
      period: string | null;
      claimedAt: string;
      xp: number;
      coins: number;
    }
  | { type: 'npcs/met'; id: string }
  | { type: 'shop/bought'; itemId: string; price: number }
  | { type: 'shop/equipped'; slot: 'petAccessory'; itemId: string | null }
  | { type: 'shop/themeChosen'; itemId: string }
  | { type: 'notes/added'; note: Note }
  | { type: 'notes/removed'; id: string }
  | { type: 'achievements/unlocked'; ids: string[]; at: string }
  | { type: 'letters/written'; letter: Letter }
  | { type: 'letters/removed'; id: string }
  | { type: 'world/bookmarkFound'; id: string }
  | { type: 'world/playerMoved'; position: Point }
  | { type: 'world/placeVisited'; placeId: string }
  | { type: 'settings/updated'; changes: Partial<Settings> };

export type ActionType = Action['type'];

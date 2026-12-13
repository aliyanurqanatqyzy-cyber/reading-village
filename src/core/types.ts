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

export type CharacterStyle = 'short' | 'braid' | 'curls' | 'beanie';

/** How the player's character looks. Colours are #rrggbb from the lists in content/characters. */
export interface Appearance {
  style: CharacterStyle;
  hair: string;
  skin: string;
  coat: string;
  scarf: string;
}

export interface Profile {
  name: string;
  /** Null until the player has created their character. */
  createdAt: string | null;
  appearance: Appearance;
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
  /** Villagers the player has talked to at least once. */
  metNpcs: string[];
  /** Hidden bookmarks the player has picked up. */
  bookmarks: string[];
}

/** A letter to your future self, written at the Post Office. */
export interface Letter {
  id: string;
  /** The book it is about, if any. */
  bookId: string | null;
  paper: string;
  text: string;
  createdAt: string;
}

export interface ActiveQuest {
  id: string;
  acceptedAt: string;
  /** The player's total for this goal when they accepted, so earlier reading does not count. */
  baseline: number;
}

export interface ClaimedQuest {
  id: string;
  /** Day or week key for daily and weekly quests; null for story quests. */
  period: string | null;
  claimedAt: string;
}

export interface QuestState {
  active: ActiveQuest[];
  claimed: ClaimedQuest[];
}

export type NoteKind = 'note' | 'quote';

/** A thought or a favourite quote about a book. */
export interface Note {
  id: string;
  bookId: string;
  kind: NoteKind;
  text: string;
  chapter: string | null;
  page: number | null;
  createdAt: string;
}

export interface Inventory {
  /** Ids of shop items the player has bought. */
  owned: string[];
  petAccessory: string | null;
  theme: string;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
}

/**
 * Rewards already paid out. Kept apart from books and notes, so editing or deleting
 * them can never pay the same reward twice.
 */
export interface RewardLedger {
  /** Books whose finish reward was paid. */
  finishedBooks: string[];
  /** How many note rewards were paid on each day (YYYY-MM-DD). */
  notesByDay: Record<string, number>;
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
  quests: QuestState;
  notes: Note[];
  inventory: Inventory;
  achievements: UnlockedAchievement[];
  letters: Letter[];
  rewards: RewardLedger;
  settings: Settings;
}

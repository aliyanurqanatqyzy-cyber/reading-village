import { DEFAULT_APPEARANCE, sanitizeAppearance } from '../content/characters.js';
import { createInitialState } from '../core/initial-state.js';
import { sanitizeBook, sanitizeEntry } from '../core/rules/books.js';
import { REWARDS } from '../core/rules/xp.js';
import { DEFAULT_THEME, shopItem } from '../content/shop.js';
import type { Letter, Note } from '../core/types.js';
import { BOOKMARKS } from '../content/bookmarks.js';
import { MAX_LETTER_LENGTH, isPaperStyle, DEFAULT_PAPER } from '../content/letters.js';
import type { GameState } from '../core/types.js';
import { CURRENT_SCHEMA_VERSION, SaveError } from './save-file.js';

type UnknownRecord = Record<string, unknown>;

/** A migration turns the state of version N into the state of version N + 1. */
export type Migration = (state: UnknownRecord) => UnknownRecord;

/** Key = the version a migration starts from. Never change an old migration; add a new one. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = Object.freeze({
  /** v1 -> v2: characters get an appearance. Old saves start with the default look. */
  1: (state) => ({
    ...state,
    profile: { ...asRecord(state.profile), appearance: { ...DEFAULT_APPEARANCE } },
  }),
  /** v2 -> v3: quests and villagers arrive. */
  2: (state) => ({
    ...state,
    world: { ...asRecord(state.world), metNpcs: [] },
    quests: { active: [], claimed: [] },
  }),
  /** v3 -> v4: notes, the shop and badges. */
  3: (state) => ({
    ...state,
    notes: [],
    inventory: { owned: [], petAccessory: null, theme: 'theme-paper' },
    achievements: [],
  }),
  /** v4 -> v5: letters to your future self and hidden bookmarks. */
  4: (state) => ({
    ...state,
    letters: [],
    world: { ...asRecord(state.world), bookmarks: [] },
  }),
  /**
   * v5 -> v6: a ledger of paid rewards. Books already finished and today's notes count
   * as paid, so nobody gets those rewards a second time.
   */
  5: (state) => {
    const books = Array.isArray(state.books) ? state.books.filter(isRecord) : [];
    const notes = Array.isArray(state.notes) ? state.notes.filter(isRecord) : [];
    const notesByDay: Record<string, number> = {};
    for (const note of notes) {
      if (typeof note.createdAt !== 'string') continue;
      const day = note.createdAt.slice(0, 10);
      notesByDay[day] = Math.min((notesByDay[day] ?? 0) + 1, REWARDS.notesPerDay);
    }
    return {
      ...state,
      rewards: {
        finishedBooks: books
          .filter((b) => b.status === 'finished' && typeof b.id === 'string')
          .map((b) => b.id),
        notesByDay,
      },
    };
  },
});

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): UnknownRecord {
  return isRecord(value) ? value : {};
}

/**
 * Reads any save (old or current) and returns a valid, current GameState.
 * Throws SaveError with a friendly message if the data cannot be used.
 */
export function migrateSave(
  raw: unknown,
  migrations: Readonly<Record<number, Migration>> = MIGRATIONS,
  targetVersion: number = CURRENT_SCHEMA_VERSION,
): GameState {
  if (!isRecord(raw) || !isRecord(raw.state)) {
    throw new SaveError('This file is not a Reading Village save.');
  }
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new SaveError('This save has no valid version number.');
  }
  if (version > targetVersion) {
    throw new SaveError(
      'This save comes from a newer version of the game. Reload the page and try again.',
    );
  }

  let state = raw.state;
  for (let v = version; v < targetVersion; v++) {
    const migrate = migrations[v];
    if (!migrate) throw new SaveError(`There is no way to upgrade saves from version ${v}.`);
    state = migrate(state);
  }
  return normalizeState(state);
}

/**
 * Fills in anything missing with defaults and drops values of the wrong type.
 * This keeps the game safe even if a save was edited by hand.
 */
export function normalizeState(raw: UnknownRecord): GameState {
  const base = createInitialState();
  const pick = (key: keyof GameState): UnknownRecord => (isRecord(raw[key]) ? raw[key] : {});
  const num = (value: unknown, fallback: number, min = 0) =>
    typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;

  const profile = pick('profile');
  const progress = pick('progress');
  const world = pick('world');
  const settings = pick('settings');
  const quests = pick('quests');
  const inventory = pick('inventory');
  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  const position = isRecord(world.position) ? world.position : null;
  const books = uniqueById((Array.isArray(raw.books) ? raw.books : []).map(sanitizeBook));
  const bookIds = new Set(books.map((b) => b.id));

  return {
    profile: {
      name: typeof profile.name === 'string' ? profile.name.slice(0, 40) : base.profile.name,
      createdAt: typeof profile.createdAt === 'string' ? profile.createdAt : null,
      appearance: sanitizeAppearance(profile.appearance),
    },
    progress: {
      level: Math.floor(num(progress.level, 1, 1)),
      xp: num(progress.xp, 0),
      coins: Math.floor(num(progress.coins, 0)),
    },
    books,
    // Entries for books that no longer exist are dropped
    readingLog: (Array.isArray(raw.readingLog) ? raw.readingLog : [])
      .map(sanitizeEntry)
      .filter((e): e is NonNullable<typeof e> => e !== null && bookIds.has(e.bookId)),
    world: {
      position:
        position && typeof position.x === 'number' && typeof position.y === 'number'
          ? { x: position.x, y: position.y }
          : null,
      visited: strings(world.visited),
      metNpcs: strings(world.metNpcs),
      bookmarks: strings(world.bookmarks).filter((id) => BOOKMARKS.some((b) => b.id === id)),
    },
    rewards: sanitizeRewards(raw.rewards),
    letters: (Array.isArray(raw.letters) ? raw.letters : [])
      .map(sanitizeLetter)
      .filter((l): l is Letter => l !== null),
    quests: {
      active: (Array.isArray(quests.active) ? quests.active : []).filter(isRecord).flatMap((q) =>
        typeof q.id === 'string' && typeof q.acceptedAt === 'string'
          ? [
              {
                id: q.id,
                acceptedAt: q.acceptedAt,
                baseline: Math.max(0, Number(q.baseline) || 0),
              },
            ]
          : [],
      ),
      claimed: (Array.isArray(quests.claimed) ? quests.claimed : [])
        .filter(isRecord)
        .flatMap((q) =>
          typeof q.id === 'string' && typeof q.claimedAt === 'string'
            ? [
                {
                  id: q.id,
                  period: typeof q.period === 'string' ? q.period : null,
                  claimedAt: q.claimedAt,
                },
              ]
            : [],
        ),
    },
    notes: (Array.isArray(raw.notes) ? raw.notes : [])
      .map(sanitizeNote)
      .filter((n): n is Note => n !== null && bookIds.has(n.bookId)),
    inventory: {
      owned: strings(inventory.owned).filter((id) => shopItem(id) !== undefined),
      petAccessory:
        typeof inventory.petAccessory === 'string' &&
        strings(inventory.owned).includes(inventory.petAccessory)
          ? inventory.petAccessory
          : null,
      theme:
        typeof inventory.theme === 'string' && shopItem(inventory.theme)?.category === 'theme'
          ? inventory.theme
          : DEFAULT_THEME,
    },
    achievements: (Array.isArray(raw.achievements) ? raw.achievements : [])
      .filter(isRecord)
      .flatMap((a) =>
        typeof a.id === 'string' && typeof a.unlockedAt === 'string'
          ? [{ id: a.id, unlockedAt: a.unlockedAt }]
          : [],
      ),
    settings: {
      sound: typeof settings.sound === 'boolean' ? settings.sound : base.settings.sound,
      theme: settings.theme === 'night' ? 'night' : 'day',
    },
  };
}

function uniqueById<T extends { id: string }>(items: ReadonlyArray<T | null>): T[] {
  const seen = new Set<string>();
  return items.filter((item): item is T => {
    if (!item || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export const MAX_NOTE_LENGTH = 1000;

function sanitizeNote(raw: unknown): Note | null {
  if (!isRecord(raw)) return null;
  const { id, bookId, kind, text, chapter, page, createdAt } = raw;
  if (
    typeof id !== 'string' ||
    typeof bookId !== 'string' ||
    typeof text !== 'string' ||
    !text.trim()
  )
    return null;
  const pageNumber = Number(page);
  return {
    id,
    bookId,
    kind: kind === 'quote' ? 'quote' : 'note',
    text: text.slice(0, MAX_NOTE_LENGTH),
    chapter: typeof chapter === 'string' && chapter.trim() ? chapter.slice(0, 20) : null,
    page: Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : null,
    createdAt: typeof createdAt === 'string' ? createdAt : new Date(0).toISOString(),
  };
}

function sanitizeLetter(raw: unknown): Letter | null {
  if (!isRecord(raw)) return null;
  const { id, bookId, paper, text, createdAt } = raw;
  if (typeof id !== 'string' || typeof text !== 'string' || !text.trim()) return null;
  return {
    id,
    bookId: typeof bookId === 'string' ? bookId : null,
    paper: isPaperStyle(paper) ? paper : DEFAULT_PAPER,
    text: text.slice(0, MAX_LETTER_LENGTH),
    createdAt: typeof createdAt === 'string' ? createdAt : new Date(0).toISOString(),
  };
}

function sanitizeRewards(raw: unknown): GameState['rewards'] {
  const value = asRecord(raw);
  const notesByDay: Record<string, number> = {};
  for (const [day, count] of Object.entries(asRecord(value.notesByDay))) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof count === 'number' && count > 0) {
      notesByDay[day] = Math.min(Math.floor(count), REWARDS.notesPerDay);
    }
  }
  const finished = Array.isArray(value.finishedBooks) ? value.finishedBooks : [];
  return {
    finishedBooks: [...new Set(finished.filter((id): id is string => typeof id === 'string'))],
    notesByDay,
  };
}

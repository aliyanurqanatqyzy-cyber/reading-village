import { sanitizeAppearance } from '../content/characters.js';
import type { ApiClient } from './client.js';
import {
  CHEER_MESSAGES,
  type CheerMessage,
  type CheerResult,
  type Friend,
  type FriendProfile,
  type LeaderboardEntry,
} from './types.js';

/*
 * The friends API. Every response is checked before the game uses it,
 * so a wrong or hostile server cannot break the page.
 */

type Json = Record<string, unknown>;

function record(value: unknown): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new TypeError('Expected an object');
  return value as Json;
}
function str(value: unknown, max = 200): string {
  if (typeof value !== 'string') throw new TypeError('Expected a string');
  return value.slice(0, max);
}
function num(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
    throw new TypeError('Expected a number');
  return Math.floor(value);
}
function list<T>(value: unknown, parse: (item: unknown) => T, max = 100): T[] {
  if (!Array.isArray(value)) throw new TypeError('Expected a list');
  return value.slice(0, max).map(parse);
}

export function parseFriend(value: unknown): Friend {
  const v = record(value);
  return {
    id: str(v.id, 64),
    name: str(v.name, 40),
    level: Math.max(1, num(v.level)),
    booksRead: num(v.booksRead),
    pagesThisWeek: num(v.pagesThisWeek),
    favoriteBook:
      v.favoriteBook === null || v.favoriteBook === undefined ? null : str(v.favoriteBook, 120),
    appearance: sanitizeAppearance(v.appearance),
    lastActive: str(v.lastActive, 40),
  };
}

export function parseProfile(value: unknown): FriendProfile {
  const v = record(value);
  return {
    ...parseFriend(v),
    cheersReceived: num(v.cheersReceived),
    recentBooks: list(
      v.recentBooks,
      (b) => {
        const book = record(b);
        return { title: str(book.title, 120), author: str(book.author, 80) };
      },
      10,
    ),
  };
}

function parseEntry(value: unknown): LeaderboardEntry {
  const v = record(value);
  return { id: str(v.id, 64), name: str(v.name, 40), pagesThisWeek: num(v.pagesThisWeek) };
}

function parseCheer(value: unknown): CheerResult {
  const v = record(value);
  const message = str(v.message, 80);
  if (!(CHEER_MESSAGES as readonly string[]).includes(message))
    throw new TypeError('Unknown cheer');
  return {
    friendId: str(v.friendId, 64),
    message: message as CheerMessage,
    cheersReceived: num(v.cheersReceived),
  };
}

export interface FriendsApi {
  list(): Promise<Friend[]>;
  profile(id: string): Promise<FriendProfile>;
  /** Adds a friend by their friend code, like READ-4821. */
  add(code: string): Promise<Friend>;
  cheer(id: string, message: CheerMessage): Promise<CheerResult>;
  leaderboard(): Promise<LeaderboardEntry[]>;
}

export function createFriendsApi(client: ApiClient): FriendsApi {
  const path = (id: string) => `/friends/${encodeURIComponent(id)}`;
  return {
    list: () => client.get('/friends', (data) => list(record(data).friends, parseFriend)),
    profile: (id) => client.get(path(id), parseProfile),
    add: (code) => client.post('/friends', { code: code.trim().toUpperCase() }, parseFriend),
    cheer: (id, message) => client.post(`${path(id)}/cheers`, { message }, parseCheer),
    leaderboard: () =>
      client.get('/leaderboard?period=week', (data) => list(record(data).entries, parseEntry)),
  };
}

/** A valid friend code looks like READ-1234. */
export const isFriendCode = (code: string) => /^READ-\d{4}$/.test(code.trim().toUpperCase());

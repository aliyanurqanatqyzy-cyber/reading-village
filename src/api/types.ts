/** What the friends API sends and receives. Your NestJS backend should use the same shapes. */
import type { Appearance } from '../core/types.js';

export interface Friend {
  id: string;
  name: string;
  level: number;
  booksRead: number;
  pagesThisWeek: number;
  favoriteBook: string | null;
  appearance: Appearance;
  /** ISO date of their last reading. */
  lastActive: string;
}

export interface FriendProfile extends Friend {
  recentBooks: Array<{ title: string; author: string }>;
  cheersReceived: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  pagesThisWeek: number;
}

export const CHEER_MESSAGES = [
  'Keep reading!',
  'Great streak!',
  'Happy reading!',
  'Loved your last book pick!',
] as const;
export type CheerMessage = (typeof CHEER_MESSAGES)[number];

export interface CheerResult {
  friendId: string;
  message: CheerMessage;
  cheersReceived: number;
}

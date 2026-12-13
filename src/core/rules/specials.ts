import { dayKey } from './books.js';
import type { GameState } from '../types.js';

/**
 * One-off rewards in the outer zones. They are stored like claimed quests,
 * so the save format does not need to change.
 */
export const SPECIALS = {
  /** Once a day: a small reward and a quote. */
  fountain: { id: 'fountain-wish', xp: 10, coins: 0, daily: true },
  /** Once ever: the treasure in the Secret Garden. */
  chest: { id: 'garden-chest', xp: 100, coins: 150, daily: false },
} as const;

export type SpecialId = keyof typeof SPECIALS;

export function specialPeriod(id: SpecialId, now: Date): string | null {
  return SPECIALS[id].daily ? dayKey(now) : null;
}

export function isSpecialUsed(id: SpecialId, state: GameState, now: Date): boolean {
  const period = specialPeriod(id, now);
  return state.quests.claimed.some((c) => c.id === SPECIALS[id].id && c.period === period);
}

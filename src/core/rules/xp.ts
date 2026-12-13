import type { Progress } from '../types.js';

/** XP needed to go from `level` to `level + 1`: 100, 175, 250, … */
export function xpToNextLevel(level: number): number {
  return 100 + 75 * (Math.max(1, level) - 1);
}

/** Total XP needed to reach `level` from level 1. */
export function totalXpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNextLevel(l);
  return total;
}

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level. */
  current: number;
  /** XP needed to finish the current level. */
  needed: number;
}

/** Works out the level from total XP. */
export function levelFromXp(totalXp: number): LevelInfo {
  let level = 1;
  let rest = Math.max(0, Math.floor(totalXp));
  while (rest >= xpToNextLevel(level)) {
    rest -= xpToNextLevel(level);
    level++;
  }
  return { level, current: rest, needed: xpToNextLevel(level) };
}

/** Adds XP and coins; the level always follows the XP. */
export function addReward(progress: Progress, xp: number, coins = 0): Progress {
  const total = Math.max(0, progress.xp + Math.round(xp));
  return {
    xp: total,
    coins: Math.max(0, progress.coins + Math.round(coins)),
    level: levelFromXp(total).level,
  };
}

/** Rewards for reading. Quests have their own rewards. */
export const REWARDS = Object.freeze({
  xpPerPage: 1,
  finishBook: { xp: 150, coins: 40 },
  note: { xp: 15, coins: 3 },
  /** Only this many notes a day earn the note reward. */
  notesPerDay: 10,
});

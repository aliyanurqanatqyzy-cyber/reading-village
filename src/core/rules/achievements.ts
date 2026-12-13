import { ACHIEVEMENTS, type AchievementId } from '../../content/achievements.js';
import { DEMO_PREFINISHED } from '../../content/demo-books.js';
import { BUILDINGS } from '../../game/map.js';
import { SPECIALS } from './specials.js';
import type { GameState } from '../types.js';
import { ownReading } from './quests.js';
import { currentStreak } from './streak.js';

/** All badges the player has earned in this state. Demo history never counts. */
export function earnedAchievements(state: GameState, now: Date): AchievementId[] {
  const finished = state.books.filter(
    (b) => b.status === 'finished' && !DEMO_PREFINISHED.has(b.id),
  ).length;
  const log = ownReading(state);
  const pages = log.reduce((sum, e) => sum + e.pages, 0);
  const streak = currentStreak(log, now);
  const visitedAll = BUILDINGS.every((b) => state.world.visited.includes(b.id));

  const checks: Record<AchievementId, boolean> = {
    'first-book': finished >= 1,
    'five-books': finished >= 5,
    'ten-books': finished >= 10,
    'twenty-five-books': finished >= 25,
    'streak-7': streak >= 7,
    'streak-30': streak >= 30,
    'pages-1000': pages >= 1000,
    'first-note': state.notes.length >= 1,
    'ten-notes': state.notes.length >= 10,
    explorer: visitedAll,
    'level-5': state.progress.level >= 5,
    'first-purchase': state.inventory.owned.length >= 1,
    'bookmark-hunter': state.world.bookmarks.length >= 5,
    'secret-gardener': state.quests.claimed.some((c) => c.id === SPECIALS.chest.id),
  };
  return ACHIEVEMENTS.map((a) => a.id).filter((id) => checks[id]);
}

/** Badges earned now that are not saved yet. Once saved, a badge is never taken away. */
export function newAchievements(state: GameState, now: Date): AchievementId[] {
  const have = new Set(state.achievements.map((a) => a.id));
  return earnedAchievements(state, now).filter((id) => !have.has(id));
}

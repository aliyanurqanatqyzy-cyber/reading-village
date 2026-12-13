import type { ReadingEntry } from '../types.js';
import { dayKey } from './books.js';

/** Days (YYYY-MM-DD) on which the player read something. */
export function readingDays(log: readonly ReadingEntry[]): Set<string> {
  return new Set(log.filter((e) => e.pages > 0 || e.minutes > 0).map((e) => e.date));
}

const shiftDay = (date: Date, days: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

/**
 * Days in a row with reading, counting back from today.
 * If today has no reading yet, the streak from yesterday still counts (the day is not over).
 */
export function currentStreak(log: readonly ReadingEntry[], today: Date): number {
  const days = readingDays(log);
  let cursor = days.has(dayKey(today)) ? today : shiftDay(today, -1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

/** Monday of the week that contains `date`, as a day key. Weekly quests use it. */
export function weekKey(date: Date): string {
  const day = (date.getDay() + 6) % 7; // Monday = 0
  return dayKey(shiftDay(date, -day));
}

export function pagesBetween(log: readonly ReadingEntry[], fromKey: string, toKey: string): number {
  return log
    .filter((e) => e.date >= fromKey && e.date <= toKey)
    .reduce((sum, e) => sum + e.pages, 0);
}

export function minutesBetween(
  log: readonly ReadingEntry[],
  fromKey: string,
  toKey: string,
): number {
  return log
    .filter((e) => e.date >= fromKey && e.date <= toKey)
    .reduce((sum, e) => sum + e.minutes, 0);
}

/** The longest run of reading days ever. */
export function longestStreak(log: readonly ReadingEntry[]): number {
  const days = [...readingDays(log)].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    if (previous) {
      const next = new Date(`${previous}T12:00:00`);
      next.setDate(next.getDate() + 1);
      run = dayKey(next) === day ? run + 1 : 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

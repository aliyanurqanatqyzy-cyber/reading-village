import type { GameState } from '../types.js';
import { dayKey } from './books.js';
import { weekKey } from './streak.js';

/** Data for the Observatory charts. Pure functions, easy to test. */

export interface Bar {
  /** Short label under the bar, e.g. "Mar" or "14 Dec". */
  label: string;
  /** Longer label for screen readers and the data table. */
  longLabel: string;
  value: number;
}

const monthName = new Intl.DateTimeFormat('en', { month: 'short' });
const monthYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });
const shortDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

const parseDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

/** Finished books in each of the last `months` calendar months, oldest first. */
export function booksPerMonth(state: GameState, now: Date, months = 12): Bar[] {
  const bars: Bar[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const first = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const prefix = dayKey(first).slice(0, 7); // YYYY-MM
    const value = state.books.filter((b) => b.finishedAt?.slice(0, 7) === prefix).length;
    bars.push({ label: monthName.format(first), longLabel: monthYear.format(first), value });
  }
  return bars;
}

/** Pages read in each of the last `weeks` weeks (Monday to Sunday), oldest first. */
export function pagesPerWeek(state: GameState, now: Date, weeks = 12): Bar[] {
  const thisMonday = parseDay(weekKey(now));
  const bars: Bar[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(thisMonday);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const from = dayKey(start);
    const to = dayKey(end);
    const value = state.readingLog
      .filter((e) => e.date >= from && e.date <= to)
      .reduce((s, e) => s + e.pages, 0);
    bars.push({
      label: shortDay.format(start),
      longLabel: `Week of ${shortDay.format(start)}`,
      value,
    });
  }
  return bars;
}

export interface CalendarDay {
  date: string;
  pages: number;
  /** 0 = no reading, 1-4 = more and more pages. */
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
}

/**
 * A calendar of the last `weeks` weeks, one column per week (Monday on top),
 * like a contribution graph. Levels make the colours.
 */
export function readingCalendar(state: GameState, now: Date, weeks = 18): CalendarDay[][] {
  const perDay = new Map<string, number>();
  for (const e of state.readingLog) perDay.set(e.date, (perDay.get(e.date) ?? 0) + e.pages);
  const today = dayKey(now);
  const firstMonday = parseDay(weekKey(now));
  firstMonday.setDate(firstMonday.getDate() - (weeks - 1) * 7);

  const columns: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const column: CalendarDay[] = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(firstMonday);
      day.setDate(day.getDate() + w * 7 + d);
      const date = dayKey(day);
      const pages = perDay.get(date) ?? 0;
      const level = pages === 0 ? 0 : pages < 10 ? 1 : pages < 25 ? 2 : pages < 50 ? 3 : 4;
      column.push({ date, pages, level, isFuture: date > today });
    }
    columns.push(column);
  }
  return columns;
}

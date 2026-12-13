import type { Season } from './types.js';

export const SEASONS: readonly Season[] = Object.freeze(['winter', 'spring', 'summer', 'autumn']);

const isSeason = (value: string): value is Season => (SEASONS as readonly string[]).includes(value);

/** Maps a month (0 = January) to a season of the northern hemisphere. */
export function seasonForMonth(month: number): Season {
  if (month === 11 || month <= 1) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'autumn';
}

/**
 * Returns the season for a date. A valid override (for example from `?season=spring`) wins,
 * which makes it easy to preview every season.
 */
export function getSeason(date: Date, override: string | null = null): Season {
  if (override && isSeason(override)) return override;
  return seasonForMonth(date.getMonth());
}

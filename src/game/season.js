export const SEASONS = Object.freeze(['winter', 'spring', 'summer', 'autumn']);

/**
 * Maps a month (0 = January) to a season of the northern hemisphere.
 * @param {number} month
 */
export function seasonForMonth(month) {
  if (month === 11 || month <= 1) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'autumn';
}

/**
 * Returns the season for a date. A valid override (for example from `?season=spring`) wins,
 * which makes it easy to preview every season.
 * @param {Date} date
 * @param {string | null} [override]
 */
export function getSeason(date, override = null) {
  if (override && SEASONS.includes(override)) return override;
  return seasonForMonth(date.getMonth());
}

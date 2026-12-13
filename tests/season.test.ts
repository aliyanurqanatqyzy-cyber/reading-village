import { describe, expect, it } from 'vitest';
import { getSeason, seasonForMonth } from '../src/game/season.js';

describe('seasonForMonth', () => {
  it('maps every month to the right season', () => {
    const expected = [
      'winter',
      'winter',
      'spring',
      'spring',
      'spring',
      'summer',
      'summer',
      'summer',
      'autumn',
      'autumn',
      'autumn',
      'winter',
    ];
    expected.forEach((season, month) => expect(seasonForMonth(month)).toBe(season));
  });
});

describe('getSeason', () => {
  it('uses the date when there is no override', () => {
    expect(getSeason(new Date(2026, 11, 14))).toBe('winter');
  });

  it('lets a valid override win', () => {
    expect(getSeason(new Date(2026, 11, 14), 'summer')).toBe('summer');
  });

  it('ignores an unknown override', () => {
    expect(getSeason(new Date(2026, 6, 1), 'monsoon')).toBe('summer');
  });
});

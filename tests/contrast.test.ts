import { describe, expect, it } from 'vitest';
import { COVER_COLORS } from '../src/core/rules/books.js';
import { contrastRatio, readableOn } from '../src/ui/contrast.js';

describe('contrast', () => {
  it('matches known WCAG ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });

  it('picks dark text on light covers and white text on dark ones', () => {
    expect(readableOn('#FFC933')).toBe('#1D2B4F');
    expect(readableOn('#2A3550')).toBe('#FFFFFF');
  });

  it('keeps every cover colour readable at the large-text level or better', () => {
    for (const cover of COVER_COLORS) {
      expect(contrastRatio(readableOn(cover), cover), cover).toBeGreaterThanOrEqual(4.5);
    }
  });
});

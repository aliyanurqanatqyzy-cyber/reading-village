import { describe, expect, it } from 'vitest';
import { questById } from '../src/content/quests.js';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import { newAchievements } from '../src/core/rules/achievements.js';
import { createBook, dayKey } from '../src/core/rules/books.js';
import { questStatus } from '../src/core/rules/quests.js';
import { SPECIALS, isSpecialUsed, specialPeriod } from '../src/core/rules/specials.js';
import { longestStreak } from '../src/core/rules/streak.js';
import { totalXpForLevel } from '../src/core/rules/xp.js';
import { freeTextUrl } from '../src/content/classics.js';
import type { Action } from '../src/core/actions.js';
import type { GameState, ReadingEntry } from '../src/core/types.js';

const NOW = new Date(2026, 11, 16, 20, 0);
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);
// XP must match the level, because the reducer always works the level out from XP
const atLevel = (level: number): GameState => ({
  ...createInitialState(),
  progress: { level, xp: totalXpForLevel(level), coins: 0 },
});
const entry = (date: string): ReadingEntry => ({
  id: date,
  bookId: 'b',
  date,
  pages: 5,
  minutes: 0,
});

describe('quests in later zones', () => {
  it('keeps the café special hidden until level 3', () => {
    const cafe = questById('daily-cafe')!;
    expect(questStatus(cafe, atLevel(2), NOW)).toBe('locked');
    expect(questStatus(cafe, atLevel(3), NOW)).toBe('active');
  });

  it('only counts the named book for a book-world trip', () => {
    const trip = questById('tilly-wonderland')!;
    const other = createBook(
      { title: 'Heidi', author: 'Spyri', totalPages: 10, color: '#18B892' },
      'other',
      NOW,
    );
    const alice = createBook(
      { title: 'Alice', author: 'Carroll', totalPages: 10, color: '#3D7BF0' },
      'reward-alice',
      NOW,
    );
    let state = run(atLevel(7), { type: 'books/added', books: [other, alice] });
    state = run(state, {
      type: 'quests/accepted',
      id: trip.id,
      acceptedAt: NOW.toISOString(),
      baseline: 0,
    });
    state = run(state, { type: 'books/finished', id: 'other', date: dayKey(NOW) });
    expect(questStatus(trip, state, NOW)).toBe('active');
    state = run(state, { type: 'books/finished', id: 'reward-alice', date: dayKey(NOW) });
    expect(questStatus(trip, state, NOW)).toBe('ready');
  });
});

describe('longest streak', () => {
  it('finds the longest run, not the current one', () => {
    const log = [
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-10',
      '2026-11-11',
    ].map(entry);
    expect(longestStreak(log)).toBe(4);
    expect(longestStreak([])).toBe(0);
  });

  it('runs across the end of a month', () => {
    expect(longestStreak(['2026-11-29', '2026-11-30', '2026-12-01'].map(entry))).toBe(3);
  });
});

describe('fountain and chest', () => {
  const claim = (id: 'fountain' | 'chest', now: Date): Action => ({
    type: 'quests/claimed',
    id: SPECIALS[id].id,
    period: specialPeriod(id, now),
    claimedAt: now.toISOString(),
    xp: SPECIALS[id].xp,
    coins: SPECIALS[id].coins,
  });

  it('lets the player wish once a day', () => {
    const start = atLevel(4);
    const state = run(start, claim('fountain', NOW), claim('fountain', NOW));
    expect(state.progress.xp).toBe(start.progress.xp + 10);
    expect(isSpecialUsed('fountain', state, NOW)).toBe(true);
    const tomorrow = new Date(NOW);
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(isSpecialUsed('fountain', state, tomorrow)).toBe(false);
  });

  it('opens the chest once and earns the Secret gardener badge', () => {
    const state = run(atLevel(8), claim('chest', NOW), claim('chest', NOW));
    expect(state.progress.coins).toBe(150);
    expect(newAchievements(state, NOW)).toContain('secret-gardener');
  });
});

describe('free texts', () => {
  it('knows links for level rewards and bookshop classics, and nothing else', () => {
    expect(freeTextUrl('reward-alice')).toBe('https://www.gutenberg.org/ebooks/11');
    expect(freeTextUrl('classic-jungle-book')).toBe('https://www.gutenberg.org/ebooks/236');
    expect(freeTextUrl('my-own-book')).toBeNull();
  });
});

describe('quests from villagers in locked zones', () => {
  it('stay locked until their zone opens, so the simple page cannot start them early', async () => {
    const { QUESTS } = await import('../src/content/quests.js');
    const barnaby = QUESTS.find((q) => q.id === 'barnaby-minutes')!;
    expect(questStatus(barnaby, atLevel(1), NOW)).toBe('locked');
    expect(questStatus(barnaby, atLevel(2), NOW)).toBe('available');
    for (const quest of QUESTS.filter((q) => q.giver === 'tilly' || q.giver === 'rowan')) {
      expect(questStatus(quest, atLevel(4), NOW), quest.id).toBe('locked');
    }
  });
});

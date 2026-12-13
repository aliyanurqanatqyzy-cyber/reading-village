import { describe, expect, it } from 'vitest';
import { questById } from '../src/content/quests.js';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import { createBook, dayKey } from '../src/core/rules/books.js';
import {
  npcAlert,
  questFor,
  questProgress,
  questStatus,
  totalFor,
} from '../src/core/rules/quests.js';
import { currentStreak, weekKey } from '../src/core/rules/streak.js';
import { addReward, levelFromXp, totalXpForLevel, xpToNextLevel } from '../src/core/rules/xp.js';
import type { Action } from '../src/core/actions.js';
import type { GameState, ReadingEntry } from '../src/core/types.js';

const NOW = new Date(2026, 11, 16, 20, 0); // a Wednesday
const day = (offset: number) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() + offset);
  return dayKey(d);
};
const entry = (date: string, pages: number, minutes = 0): ReadingEntry => ({
  id: `${date}-${pages}`,
  bookId: 'b',
  date,
  pages,
  minutes,
});
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

function reading(pages = 300) {
  const book = createBook(
    { title: 'Heidi', author: 'Spyri', totalPages: pages, color: '#18B892' },
    'b',
    NOW,
  );
  return run(createInitialState(), { type: 'books/added', books: [book] });
}
const log = (pages: number, date = day(0), minutes = 0): Action => ({
  type: 'pages/logged',
  entryId: `${date}-${pages}-${minutes}`,
  bookId: 'b',
  pages,
  minutes,
  date,
});

describe('levels', () => {
  it('needs 100 XP for level 2, then 75 more each level', () => {
    expect([1, 2, 3, 4].map(xpToNextLevel)).toEqual([100, 175, 250, 325]);
    expect(totalXpForLevel(3)).toBe(275);
  });

  it('works out the level and the progress inside it', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, current: 0, needed: 100 });
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100)).toEqual({ level: 2, current: 0, needed: 175 });
    expect(levelFromXp(300)).toEqual({ level: 3, current: 25, needed: 250 });
  });

  it('keeps the level in step with XP and never goes below zero coins', () => {
    expect(addReward({ level: 1, xp: 90, coins: 5 }, 20, -10)).toEqual({
      level: 2,
      xp: 110,
      coins: 0,
    });
  });
});

describe('reading rewards', () => {
  it('gives 1 XP per page', () => {
    expect(run(reading(), log(30)).progress).toEqual({ level: 1, xp: 30, coins: 0 });
  });

  it('gives the finish bonus once, when the last page is logged', () => {
    const state = run(reading(100), log(100), log(5));
    expect(state.progress).toMatchObject({ xp: 100 + 150, coins: 40, level: 2 });
  });

  it('gives the finish bonus for "I finished it" too, but not twice', () => {
    const finish: Action = { type: 'books/finished', id: 'b', date: day(0) };
    expect(run(reading(), finish, finish).progress).toMatchObject({ xp: 150, coins: 40 });
  });
});

describe('streaks', () => {
  it('counts days in a row up to today', () => {
    expect(currentStreak([entry(day(-2), 5), entry(day(-1), 5), entry(day(0), 5)], NOW)).toBe(3);
  });

  it('keeps yesterday’s streak alive until today is over', () => {
    expect(currentStreak([entry(day(-2), 5), entry(day(-1), 5)], NOW)).toBe(2);
  });

  it('breaks on a missed day', () => {
    expect(currentStreak([entry(day(-3), 5), entry(day(-1), 5), entry(day(0), 5)], NOW)).toBe(2);
    expect(currentStreak([entry(day(-2), 5)], NOW)).toBe(0);
  });

  it('starts weeks on Monday', () => {
    expect(weekKey(NOW)).toBe(day(-2));
  });
});

describe('story quests', () => {
  const firstPages = questById('olive-first-pages')!;
  const accept = (state: GameState): Action => ({
    type: 'quests/accepted',
    id: firstPages.id,
    acceptedAt: NOW.toISOString(),
    baseline: totalFor(firstPages.goal, state, NOW),
  });

  it('is available, then active, then ready', () => {
    let state = run(reading(), log(50)); // read before accepting
    expect(questStatus(firstPages, state, NOW)).toBe('available');
    state = run(state, accept(state));
    expect(questStatus(firstPages, state, NOW)).toBe('active');
    expect(questProgress(firstPages, state, NOW)).toEqual({ current: 0, target: 20 }); // earlier pages do not count
    state = run(state, log(25));
    expect(questProgress(firstPages, state, NOW)).toEqual({ current: 20, target: 20 });
    expect(questStatus(firstPages, state, NOW)).toBe('ready');
  });

  it('pays the reward once and unlocks the next quest in the chain', () => {
    let state = reading();
    state = run(state, accept(state), log(20));
    const claim: Action = {
      type: 'quests/claimed',
      id: firstPages.id,
      period: null,
      claimedAt: NOW.toISOString(),
      ...firstPages.reward,
    };
    state = run(state, claim, claim);
    expect(state.progress).toMatchObject({ xp: 20 + 60, coins: 15 });
    expect(questStatus(firstPages, state, NOW)).toBe('claimed');
    expect(questStatus(questById('olive-own-book')!, state, NOW)).toBe('available');
    expect(questStatus(questById('olive-last-page')!, state, NOW)).toBe('locked');
  });

  it('shows "!" over a villager with news, and nothing when there is no news', () => {
    let state = reading();
    expect(npcAlert('olive', state, NOW)).toBe('new');
    state = run(state, accept(state), { type: 'npcs/met', id: 'olive' });
    expect(npcAlert('olive', state, NOW)).toBeNull();
    state = run(state, log(20));
    expect(npcAlert('olive', state, NOW)).toBe('ready');
    expect(questFor('olive', state, NOW)?.status).toBe('ready');
  });
});

describe('daily and weekly quests', () => {
  const daily = questById('daily-pages')!;
  const weeklyDays = questById('weekly-days')!;

  it('counts only today for a daily quest', () => {
    const state = run(reading(), log(30, day(-1)), log(4));
    expect(questProgress(daily, state, NOW)).toEqual({ current: 4, target: 10 });
  });

  it('can be claimed once a day, and again tomorrow', () => {
    let state = run(reading(), log(12));
    const claim = (date: Date): Action => ({
      type: 'quests/claimed',
      id: daily.id,
      period: dayKey(date),
      claimedAt: date.toISOString(),
      ...daily.reward,
    });
    state = run(state, claim(NOW));
    expect(questStatus(daily, state, NOW)).toBe('claimed');
    const tomorrow = new Date(NOW);
    tomorrow.setDate(tomorrow.getDate() + 1);
    state = run(state, log(10, dayKey(tomorrow)));
    expect(questStatus(daily, state, tomorrow)).toBe('ready');
  });

  it('counts reading days in this week only', () => {
    const state = run(reading(), log(5, day(-3)), log(5, day(-2)), log(5, day(-1)), log(5));
    expect(questProgress(weeklyDays, state, NOW)).toEqual({ current: 3, target: 5 }); // Monday to Wednesday
  });
});

describe('demo books and quests', () => {
  it('ignores the demo history but counts what the player reads in a demo book', async () => {
    const { createDemoLibrary } = await import('../src/content/demo-books.js');
    let state = run(createInitialState(), { type: 'books/demoAdded', ...createDemoLibrary(NOW) });
    const daily = questById('daily-pages')!;
    expect(questProgress(daily, state, NOW).current).toBe(0);
    expect(totalFor(questById('olive-last-page')!.goal, state, NOW)).toBe(0);

    state = run(state, {
      type: 'pages/logged',
      entryId: 'mine',
      bookId: 'demo-willows',
      pages: 12,
      minutes: 0,
      date: dayKey(NOW),
    });
    expect(questProgress(daily, state, NOW).current).toBe(10);
    state = run(state, { type: 'books/finished', id: 'demo-willows', date: dayKey(NOW) });
    expect(totalFor(questById('olive-last-page')!.goal, state, NOW)).toBe(1);
  });
});

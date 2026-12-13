import { QUESTS, type Goal, type QuestDef } from '../../content/quests.js';
import { DEMO_PREFINISHED, isDemoEntry } from '../../content/demo-books.js';
import type { NpcId } from '../../content/npcs.js';
import type { GameState } from '../types.js';
import { dayKey } from './books.js';
import { currentStreak, minutesBetween, pagesBetween, readingDays, weekKey } from './streak.js';

export type QuestStatus = 'locked' | 'available' | 'active' | 'ready' | 'claimed';

export interface QuestProgress {
  current: number;
  target: number;
}

const targetOf = (goal: Goal) => ('count' in goal ? goal.count : 1);

/** Goals that are measured "right now" rather than counted up since the quest began. */
const isAbsolute = (goal: Goal) =>
  goal.kind === 'visit' || goal.kind === 'streak' || goal.kind === 'finishBook';

/** The period a claim belongs to: today for daily quests, this week for weekly, none for story. */
export function periodOf(quest: QuestDef, now: Date): string | null {
  if (quest.type === 'daily') return dayKey(now);
  if (quest.type === 'weekly') return weekKey(now);
  return null;
}

/**
 * Reading that counts for quests: everything the player logged themselves,
 * even in a demo book, but not the made-up history that comes with the demo.
 */
export function ownReading(state: GameState): GameState['readingLog'] {
  return state.readingLog.filter((e) => !isDemoEntry(e));
}

/** The player's all-time total for a goal. Story quests remember it when accepted. */
export function totalFor(goal: Goal, state: GameState, now: Date): number {
  const log = ownReading(state);
  switch (goal.kind) {
    case 'pages':
      return log.reduce((sum, e) => sum + e.pages, 0);
    case 'minutes':
      return log.reduce((sum, e) => sum + e.minutes, 0);
    case 'finish':
      return state.books.filter((b) => b.status === 'finished' && !DEMO_PREFINISHED.has(b.id))
        .length;
    case 'addBook':
      return state.books.filter((b) => !b.isDemo && !b.id.startsWith('reward-')).length;
    case 'visit':
      return state.world.visited.includes(goal.place) ? 1 : 0;
    case 'streak':
      return currentStreak(log, now);
    case 'readingDays':
      return readingDays(log).size;
    case 'finishBook':
      return state.books.some((b) => b.id === goal.bookId && b.status === 'finished') ? 1 : 0;
    case 'noteOnChapter':
      return state.notes.filter((n) => n.chapter?.trim().toLowerCase() === goal.chapter).length;
  }
}

/** Progress inside the current day or week, for daily and weekly quests. */
function periodTotal(goal: Goal, state: GameState, now: Date, from: string): number {
  const to = dayKey(now);
  const log = ownReading(state);
  switch (goal.kind) {
    case 'pages':
      return pagesBetween(log, from, to);
    case 'minutes':
      return minutesBetween(log, from, to);
    case 'readingDays':
      return [...readingDays(log)].filter((d) => d >= from && d <= to).length;
    default:
      return totalFor(goal, state, now);
  }
}

export function questProgress(quest: QuestDef, state: GameState, now: Date): QuestProgress {
  const target = targetOf(quest.goal);
  let current = 0;
  if (quest.type === 'story') {
    const active = state.quests.active.find((q) => q.id === quest.id);
    if (active) {
      const total = totalFor(quest.goal, state, now);
      current = isAbsolute(quest.goal) ? total : total - active.baseline;
    }
  } else {
    current = periodTotal(quest.goal, state, now, periodOf(quest, now) ?? dayKey(now));
  }
  return { current: Math.min(Math.max(current, 0), target), target };
}

export function isClaimed(quest: QuestDef, state: GameState, now: Date): boolean {
  const period = periodOf(quest, now);
  return state.quests.claimed.some((c) => c.id === quest.id && c.period === period);
}

export function questStatus(quest: QuestDef, state: GameState, now: Date): QuestStatus {
  if (isClaimed(quest, state, now)) return 'claimed';
  if (quest.minLevel && state.progress.level < quest.minLevel) return 'locked';
  if (quest.type === 'story') {
    if (quest.requires && !state.quests.claimed.some((c) => c.id === quest.requires))
      return 'locked';
    if (!state.quests.active.some((q) => q.id === quest.id)) return 'available';
  }
  const { current, target } = questProgress(quest, state, now);
  return current >= target ? 'ready' : 'active';
}

/** The quest a villager wants to talk about: a reward first, then a new task, then the current one. */
export function questFor(
  npc: NpcId,
  state: GameState,
  now: Date,
): { quest: QuestDef; status: QuestStatus } | null {
  const own = QUESTS.filter((q) => q.giver === npc).map((quest) => ({
    quest,
    status: questStatus(quest, state, now),
  }));
  return (
    own.find((q) => q.status === 'ready') ??
    own.find((q) => q.status === 'available') ??
    own.find((q) => q.status === 'active') ??
    null
  );
}

/** What to show above a villager's head. */
export function npcAlert(npc: NpcId, state: GameState, now: Date): 'new' | 'ready' | null {
  const next = questFor(npc, state, now);
  if (next?.status === 'ready') return 'ready';
  if (next?.status === 'available' || !state.world.metNpcs.includes(npc)) return 'new';
  return null;
}

/** Quests to show in the HUD tracker: rewards waiting first, then active ones. */
export function trackedQuests(state: GameState, now: Date, limit = 3) {
  const rank: Record<QuestStatus, number> = {
    ready: 0,
    active: 1,
    available: 2,
    locked: 3,
    claimed: 4,
  };
  return QUESTS.map((quest) => ({
    quest,
    status: questStatus(quest, state, now),
    progress: questProgress(quest, state, now),
  }))
    .filter((q) => q.status === 'ready' || q.status === 'active')
    .sort((a, b) => rank[a.status] - rank[b.status])
    .slice(0, limit);
}

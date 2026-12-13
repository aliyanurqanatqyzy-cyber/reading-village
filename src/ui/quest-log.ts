import { ACHIEVEMENTS } from '../content/achievements.js';
import { NPCS } from '../content/npcs.js';
import { formatDay } from './format.js';
import { QUESTS, type QuestDef, type QuestType } from '../content/quests.js';
import type { GameStore } from '../core/game-store.js';
import {
  periodOf,
  questProgress,
  questStatus,
  totalFor,
  type QuestStatus,
} from '../core/rules/quests.js';
import type { GameState } from '../core/types.js';
import { el } from './dom.js';
import { createModal } from './modal.js';
import { rerender } from './panels/rerender.js';
import type { Toaster } from './toast.js';

/** Pays out a quest that is ready. Returns false if it was not ready. */
export function claimQuest(
  store: Pick<GameStore, 'getState' | 'dispatch'>,
  toaster: Toaster,
  quest: QuestDef,
  now = new Date(),
): boolean {
  if (questStatus(quest, store.getState(), now) !== 'ready') return false;
  store.dispatch({
    type: 'quests/claimed',
    id: quest.id,
    period: periodOf(quest, now),
    claimedAt: now.toISOString(),
    ...quest.reward,
  });
  toaster.show(
    `${quest.title} complete: +${quest.reward.xp} XP, +${quest.reward.coins} coins`,
    'success',
  );
  return true;
}

const SECTIONS: ReadonlyArray<{ type: QuestType; title: string; empty: string }> = [
  {
    type: 'story',
    title: 'From the villagers',
    empty: 'No tasks right now. Look for a yellow "!" above a villager.',
  },
  { type: 'daily', title: 'Today', empty: '' },
  { type: 'weekly', title: 'This week', empty: '' },
];

const STATUS_TEXT: Partial<Record<QuestStatus, string>> = {
  available: 'New',
  active: 'In progress',
  ready: 'Reward ready',
  claimed: 'Done',
};

function badgesSection(state: GameState): HTMLElement {
  const unlocked = new Map(state.achievements.map((a) => [a.id, a.unlockedAt]));
  return el(
    'section',
    { class: 'card', 'aria-labelledby': 'badges-heading' },
    el(
      'h3',
      { id: 'badges-heading', class: 'card__title' },
      `Badges (${unlocked.size} of ${ACHIEVEMENTS.length})`,
    ),
    el(
      'ul',
      { class: 'badges' },
      ...ACHIEVEMENTS.map((a) => {
        const at = unlocked.get(a.id);
        return el(
          'li',
          { class: `badge-item${at ? '' : ' badge-item--locked'}` },
          el(
            'span',
            { class: 'badge-item__medal', style: `--medal: ${a.color}`, 'aria-hidden': 'true' },
            at ? a.icon : '?',
          ),
          el('span', { class: 'badge-item__name' }, a.name),
          el('span', { class: 'badge-item__text' }, a.text),
          el('span', { class: 'badge-item__date' }, at ? `Earned ${formatDay(at)}` : 'Not yet'),
        );
      }),
    ),
  );
}

export interface QuestLog {
  open(): void;
}

export interface QuestListOptions {
  store: GameStore;
  toaster: Toaster;
  /** True on the simple page, where quests start with a button instead of a villager. */
  canAccept?: boolean;
}

function questRow(
  quest: QuestDef,
  state: GameState,
  now: Date,
  opts: QuestListOptions,
): HTMLElement | null {
  const { store, toaster, canAccept } = opts;
  const status = questStatus(quest, state, now);
  if (status === 'locked') return null;
  // Story tasks that are done move to the "completed" count
  if (quest.type === 'story' && status === 'claimed') return null;
  const progress = questProgress(quest, state, now);
  const giver = quest.giver ? NPCS[quest.giver].name : null;
  const percent = Math.round((progress.current / progress.target) * 100);

  let action: HTMLElement | null = null;
  if (status === 'ready') {
    const claim = el(
      'button',
      { type: 'button', class: 'btn btn--primary', 'data-key': `claim-${quest.id}` },
      'Claim reward',
    );
    claim.addEventListener('click', () => claimQuest(store, toaster, quest));
    action = claim;
  } else if (status === 'available' && canAccept) {
    // The simple page has no villagers to talk to, so quests start with a button
    const accept = el(
      'button',
      { type: 'button', class: 'btn', 'data-key': `accept-${quest.id}` },
      'Accept quest',
    );
    accept.addEventListener('click', () =>
      store.dispatch({
        type: 'quests/accepted',
        id: quest.id,
        acceptedAt: new Date().toISOString(),
        baseline: totalFor(quest.goal, store.getState(), new Date()),
      }),
    );
    action = accept;
  } else if (status === 'available' && giver) {
    action = el('p', { class: 'quest__hint' }, `Talk to ${giver} to start.`);
  }

  return el(
    'li',
    { class: `quest quest--${status}` },
    el(
      'div',
      { class: 'quest__head' },
      el('h4', { class: 'quest__title' }, quest.title),
      el('span', { class: `badge badge--quest-${status}` }, STATUS_TEXT[status] ?? ''),
    ),
    el('p', { class: 'quest__task' }, quest.task, giver ? ` · from ${giver}` : ''),
    status === 'available'
      ? null
      : el(
          'div',
          { class: 'quest__progress' },
          el(
            'span',
            { class: 'quest__track', 'aria-hidden': 'true' },
            el('span', { class: 'quest__fill', style: `width: ${percent}%` }),
          ),
          el('span', { class: 'quest__count' }, `${progress.current} / ${progress.target}`),
        ),
    el(
      'p',
      { class: 'quest__reward' },
      `Reward: ${quest.reward.xp} XP and ${quest.reward.coins} coins`,
    ),
    action,
  );
}

/** The quest list and badges, used by the quest log window and by the simple page. */
export function renderQuestList(root: HTMLElement, opts: QuestListOptions): void {
  const state = opts.store.getState();
  const now = new Date();
  const done = QUESTS.filter(
    (q) => q.type === 'story' && questStatus(q, state, now) === 'claimed',
  ).length;
  root.replaceChildren(
    ...SECTIONS.map(({ type, title, empty }) => {
      const rows = QUESTS.filter((q) => q.type === type)
        .map((q) => questRow(q, state, now, opts))
        .filter((r): r is HTMLElement => r !== null);
      return el(
        'section',
        { class: 'card', 'aria-labelledby': `quests-${type}` },
        el('h3', { id: `quests-${type}`, class: 'card__title' }, title),
        rows.length
          ? el('ul', { class: 'quest-list' }, ...rows)
          : el('p', { class: 'empty' }, empty),
      );
    }),
    el(
      'p',
      { class: 'field__help' },
      `Story quests completed: ${done}. Daily quests reset at midnight, weekly ones on Monday.`,
    ),
    badgesSection(state),
  );
}

export function createQuestLog(
  store: GameStore,
  toaster: Toaster,
  onOpenChange: (open: boolean) => void,
): QuestLog {
  let unsubscribe: (() => void) | null = null;
  const modal = createModal({
    id: 'quest-log',
    title: 'Quest log',
    accent: 'var(--ink)',
    className: 'modal--panel',
    onOpen: () => onOpenChange(true),
    onClose: () => {
      unsubscribe?.();
      unsubscribe = null;
      onOpenChange(false);
    },
  });

  const render = () => rerender(modal.body, () => renderQuestList(modal.body, { store, toaster }));

  return {
    open() {
      unsubscribe?.();
      unsubscribe = store.subscribe(() => render());
      render();
      modal.open();
    },
  };
}

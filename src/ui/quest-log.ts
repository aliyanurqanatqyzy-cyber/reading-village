import { NPCS } from '../content/npcs.js';
import { QUESTS, type QuestDef, type QuestType } from '../content/quests.js';
import type { GameStore } from '../core/game-store.js';
import { periodOf, questProgress, questStatus, type QuestStatus } from '../core/rules/quests.js';
import type { GameState } from '../core/types.js';
import { el } from './dom.js';
import { createModal } from './modal.js';
import type { Toaster } from './toast.js';

/** Pays out a quest that is ready. Returns false if it was not ready. */
export function claimQuest(
  store: GameStore,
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

export interface QuestLog {
  open(): void;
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

  function row(quest: QuestDef, state: GameState, now: Date): HTMLElement | null {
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

  function render() {
    const state = store.getState();
    const now = new Date();
    const done = QUESTS.filter(
      (q) => q.type === 'story' && questStatus(q, state, now) === 'claimed',
    ).length;
    modal.body.replaceChildren(
      ...SECTIONS.map(({ type, title, empty }) => {
        const rows = QUESTS.filter((q) => q.type === type)
          .map((q) => row(q, state, now))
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
    );
  }

  return {
    open() {
      unsubscribe?.();
      unsubscribe = store.subscribe(() => render());
      render();
      modal.open();
    },
  };
}

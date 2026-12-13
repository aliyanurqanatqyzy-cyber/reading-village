import { NPCS, OWL_WELCOME, type Line, type NpcId } from '../content/npcs.js';
import type { GameStore } from '../core/game-store.js';
import { questFor, questProgress, totalFor } from '../core/rules/quests.js';
import type { Dialogue, DialogueLine } from './dialogue.js';
import { claimQuest } from './quest-log.js';
import type { Toaster } from './toast.js';

export interface Villagers {
  talkTo(npc: NpcId): Promise<void>;
  /** Olive's three-line welcome for a brand-new player. */
  welcome(): Promise<void>;
}

export function createVillagers(store: GameStore, dialogue: Dialogue, toaster: Toaster): Villagers {
  /** Which chatter line each villager says next, so they do not repeat themselves. */
  const nextChatter = new Map<NpcId, number>();

  const line = (npc: NpcId, value: string | Line): DialogueLine => {
    const { text, source } = typeof value === 'string' ? { text: value, source: undefined } : value;
    return { speaker: NPCS[npc].name, text, ...(source ? { source } : {}) };
  };

  async function talkTo(npc: NpcId) {
    if (dialogue.isOpen) return;
    const now = new Date();
    store.dispatch({ type: 'npcs/met', id: npc });
    const next = questFor(npc, store.getState(), now);

    if (next?.status === 'ready') {
      await dialogue.say([line(npc, next.quest.thanks ?? 'Thank you!')]);
      claimQuest(store, toaster, next.quest, now);
      return;
    }

    if (next?.status === 'available') {
      const { quest } = next;
      const choice = await dialogue.say(
        [
          line(npc, quest.offer ?? quest.task),
          line(
            npc,
            `${quest.task}. Reward: ${quest.reward.xp} XP and ${quest.reward.coins} coins.`,
          ),
        ],
        ['Accept', 'Not now'],
      );
      if (choice === 0) {
        const state = store.getState();
        store.dispatch({
          type: 'quests/accepted',
          id: quest.id,
          acceptedAt: now.toISOString(),
          baseline: totalFor(quest.goal, state, now),
        });
        toaster.show(`New quest: ${quest.title}. Press J to see your quests.`, 'success');
      }
      return;
    }

    if (next?.status === 'active') {
      const { current, target } = questProgress(next.quest, store.getState(), now);
      await dialogue.say([
        line(npc, `${next.quest.reminder ?? next.quest.task} (${current} of ${target} done.)`),
      ]);
      return;
    }

    const chatter = NPCS[npc].chatter;
    const index = nextChatter.get(npc) ?? 0;
    nextChatter.set(npc, (index + 1) % chatter.length);
    await dialogue.say([line(npc, chatter[index] ?? 'Hello!')]);
  }

  return {
    talkTo,
    async welcome() {
      store.dispatch({ type: 'npcs/met', id: 'olive' });
      await dialogue.say(OWL_WELCOME.map((text) => line('olive', text)));
    },
  };
}

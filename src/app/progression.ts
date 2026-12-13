import { ACHIEVEMENTS } from '../content/achievements.js';
import { rewardBookForLevel } from '../content/reward-books.js';
import type { GameStore } from '../core/game-store.js';
import { newAchievements } from '../core/rules/achievements.js';
import { createBook } from '../core/rules/books.js';
import type { SaveManager } from '../save/save-manager.js';
import type { Toaster } from '../ui/toast.js';

export interface ProgressionOptions {
  store: GameStore;
  saves: SaveManager;
  toaster: Toaster;
  /** Each page shows a new level its own way (the game celebrates, the simple page uses a toast). */
  onLevelUp(from: number, to: number): void;
  /** False while nothing should be announced yet (the game waits for the character). */
  ready(): boolean;
}

/**
 * What happens as the reader progresses, shared by the game and the simple page:
 * level rewards, badges, and saving important changes at once.
 */
export function watchProgression({
  store,
  saves,
  toaster,
  onLevelUp,
  ready,
}: ProgressionOptions): () => void {
  function addRewardBooks(from: number, to: number) {
    const known = new Set(store.getState().books.map((b) => b.id));
    const now = new Date();
    for (let level = from + 1; level <= to; level++) {
      const reward = rewardBookForLevel(level);
      if (!reward || known.has(reward.id)) continue;
      const book = createBook(
        {
          title: reward.title,
          author: reward.author,
          totalPages: reward.pages,
          color: reward.color,
        },
        reward.id,
        now,
      );
      store.dispatch({ type: 'books/added', books: [book] });
    }
  }

  function checkAchievements() {
    if (!ready()) return;
    const fresh = newAchievements(store.getState(), new Date());
    if (!fresh.length) return;
    store.dispatch({ type: 'achievements/unlocked', ids: fresh, at: new Date().toISOString() });
    for (const id of fresh) {
      const badge = ACHIEVEMENTS.find((a) => a.id === id);
      if (badge) toaster.show(`Badge earned: ${badge.name}. See it with your quests.`, 'success');
    }
  }

  const unsubscribe = store.subscribe((state, previous) => {
    if (state.progress.level > previous.progress.level && ready()) {
      addRewardBooks(previous.progress.level, state.progress.level);
      onLevelUp(previous.progress.level, state.progress.level);
    }
    // Rewards and new books are saved at once, so closing the tab right away never loses them
    const important =
      state.progress.level !== previous.progress.level ||
      state.quests.claimed.length !== previous.quests.claimed.length ||
      state.books.length !== previous.books.length;
    if (important) void saves.flush();
    checkAchievements();
  });
  checkAchievements();
  return unsubscribe;
}

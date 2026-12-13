import '@fontsource/alegreya/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/ui.css';
import './styles/creator.css';
import './styles/panels.css';
import './styles/hud.css';
import './styles/themes.css';

import { ACHIEVEMENTS } from './content/achievements.js';
import { createApi } from './api/index.js';
import { createDemoLibrary } from './content/demo-books.js';
import { NPCS, type NpcId } from './content/npcs.js';
import { rewardBookForLevel } from './content/reward-books.js';
import { createGameStore } from './core/game-store.js';
import { createBook } from './core/rules/books.js';
import { newAchievements } from './core/rules/achievements.js';
import { npcAlert } from './core/rules/quests.js';
import { SPECIALS, isSpecialUsed, specialPeriod, type SpecialId } from './core/rules/specials.js';
import { quoteOfTheDay } from './ui/panels/places.js';
import { levelFromXp } from './core/rules/xp.js';
import { createGame } from './game/engine.js';
import { ZONES } from './game/map.js';
import { getSeason } from './game/season.js';
import { SaveError } from './save/save-file.js';
import { createSaveManager } from './save/save-manager.js';
import { createIndexedDbStorage, createMemoryStorage, type SaveStorage } from './save/storage.js';
import { createCharacterCreator } from './ui/character-creator.js';
import { createAudio } from './ui/audio.js';
import { createDialogue } from './ui/dialogue.js';
import { createEmoteWheel } from './ui/emote-wheel.js';
import { createToggles } from './ui/toggles.js';
import { createWorldMap } from './ui/world-map.js';
import { BOOKMARKS } from './content/bookmarks.js';
import { createFriends } from './ui/friends.js';
import { createHint } from './ui/hint.js';
import { createHud } from './ui/hud.js';
import { createLevelUp } from './ui/level-up.js';
import { PANELS } from './ui/panels/index.js';
import { createPanelHost } from './ui/panels/panel-host.js';
import { createQuestLog } from './ui/quest-log.js';
import { createSettings } from './ui/settings.js';
import { createToaster } from './ui/toast.js';
import { createVillagers } from './ui/villagers.js';

function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing #${id} in index.html`);
  return element;
}

/** IndexedDB can be missing, for example in some private browsing modes. */
function pickStorage(): { storage: SaveStorage; persistent: boolean } {
  if (typeof indexedDB === 'undefined')
    return { storage: createMemoryStorage(), persistent: false };
  return { storage: createIndexedDbStorage(), persistent: true };
}

async function start() {
  const params = new URLSearchParams(window.location.search);
  // ?debug shows the frame rate; ?debug=collisions also paints solid tiles red
  const debug = params.has('debug');
  const showCollisions = params.get('debug') === 'collisions';
  const toaster = createToaster();
  const store = createGameStore();
  const { storage, persistent } = pickStorage();

  // ---- Load the save ----------------------------------------------------------
  const saves = createSaveManager({
    store,
    storage,
    onError: () =>
      toaster.show(
        'Your progress could not be saved. Export a save in Settings to keep it.',
        'error',
      ),
  });
  try {
    await saves.load();
  } catch (error) {
    const reason = error instanceof SaveError ? error.message : 'Your save could not be read.';
    toaster.show(`${reason} Autosave is paused so your old save stays safe.`, 'error');
  }
  if (!persistent)
    toaster.show('This browser cannot store saves. Use Export save to keep your progress.');

  // Development only: ?level=5 previews a level without touching the save
  const levelOverride = import.meta.env.DEV ? Number(params.get('level')) || null : null;
  const currentLevel = () => levelOverride ?? store.getState().progress.level;

  const stage = requireElement('stage', HTMLElement);
  const hint = createHint(stage);
  const fpsElement = requireElement('fps', HTMLOutputElement);
  fpsElement.hidden = !debug;

  // ---- Keyboard control is off while any window or conversation is open ---------
  const blockers = new Set<string>();
  const block = (name: string) => (open: boolean) => {
    if (open) blockers.add(name);
    else blockers.delete(name);
    game.setInputEnabled(blockers.size === 0);
  };

  // ---- What the village looks like for this reader ---------------------------------
  const finishedCount = () => store.getState().books.filter((b) => b.status === 'finished').length;
  const MAX_LAMPS = 24;
  const season = getSeason(new Date(), params.get('season'));
  const audio = createAudio();

  // ---- The game ------------------------------------------------------------------
  const game = createGame(requireElement('game', HTMLCanvasElement), {
    season,
    debug: showCollisions,
    fpsElement: debug ? fpsElement : null,
    startPosition: store.getState().world.position,
    level: currentLevel(),
    appearance: store.getState().profile.appearance,
    owned: store.getState().inventory.owned,
    petAccessory: store.getState().inventory.petAccessory,
    foundBookmarks: store.getState().world.bookmarks,
    litLamps: Math.min(MAX_LAMPS, finishedCount()),
    finishedBooks: finishedCount(),
    night: store.getState().settings.theme === 'night',
    minimap: requireElement('minimap', HTMLCanvasElement),
    onStep: () => audio.step(),
    onMap: () => openMap(),
    onEmotes: () => emoteWheel.toggle(),
    onBookmark: (id) => {
      const spot = BOOKMARKS.find((b) => b.id === id);
      store.dispatch({ type: 'world/bookmarkFound', id });
      const found = store.getState().world.bookmarks.length;
      toaster.show(
        `Golden bookmark found ${spot?.place ?? ''}! (${found} of 5) +25 XP, +10 coins`,
        'success',
      );
    },
    onPlayerMoved: (position) => store.dispatch({ type: 'world/playerMoved', position }),
    onHint: (text) => hint.show(text),
    onEnterBuilding: (building) =>
      store.dispatch({ type: 'world/placeVisited', placeId: building }),
    onOpenPanel: (panel) => {
      if (panel === 'wardrobe') openCreator('edit');
      else panels.open(PANELS[panel]);
    },
    onTalk: (npc) => void villagers.talkTo(npc),
    onQuestLog: () => questLog.open(),
    onSpecial: (what) => void useSpecial(what),
    onFriends: () => friends.open(),
  });

  /** The wishing fountain (once a day) and the secret chest (once ever). */
  async function useSpecial(what: SpecialId) {
    const now = new Date();
    const special = SPECIALS[what];
    if (isSpecialUsed(what, store.getState(), now)) {
      await dialogue.say([
        what === 'fountain'
          ? {
              speaker: 'Wishing fountain',
              text: 'The water is calm. You already made a wish today. Come back tomorrow!',
            }
          : { speaker: 'Old chest', text: 'Only a few rose petals are left inside.' },
      ]);
      return;
    }
    const lines =
      what === 'fountain'
        ? (() => {
            const quote = quoteOfTheDay(now);
            return [
              {
                speaker: 'Wishing fountain',
                text: 'You make a wish. The water sparkles and whispers…',
              },
              {
                speaker: 'Wishing fountain',
                text: quote?.text ?? '',
                ...(quote?.source ? { source: quote.source } : {}),
              },
            ];
          })()
        : [
            {
              speaker: 'Old chest',
              text: 'The lid creaks open. Inside: a golden bookmark, a pressed rose and a heap of coins!',
            },
          ];
    await dialogue.say(lines);
    store.dispatch({
      type: 'quests/claimed',
      id: special.id,
      period: specialPeriod(what, now),
      claimedAt: now.toISOString(),
      xp: special.xp,
      coins: special.coins,
    });
    toaster.show(`+${special.xp} XP${special.coins ? `, +${special.coins} coins` : ''}`, 'success');
  }

  // Development only, with ?debug: lets automated tests move around quickly
  if (import.meta.env.DEV && debug) Object.assign(window, { __readingVillage: { game, store } });

  // ---- Windows and conversations ----------------------------------------------------
  const dialogue = createDialogue(stage, block('dialogue'));
  const villagers = createVillagers(store, dialogue, toaster);
  const questLog = createQuestLog(store, toaster, block('quests'));
  const levelUp = createLevelUp(block('level-up'));
  const hud = createHud(stage, { onOpenQuests: () => questLog.open() });
  const panels = createPanelHost({
    store,
    toaster,
    onOpenChange: block('panel'),
    onLeaveBuilding: () => game.leaveBuilding(),
  });

  const emoteWheel = createEmoteWheel(stage, (kind) => game.emote(kind), block('emotes'));
  const worldMap = createWorldMap(
    season,
    (id) => {
      if (!game.travelTo(id)) toaster.show('That place is not open yet.', 'error');
    },
    block('map'),
  );
  function openMap() {
    worldMap.open(store.getState(), currentLevel(), game.villagePosition());
  }
  requireElement('minimap-button', HTMLButtonElement).addEventListener('click', openMap);

  const { friends: friendsApi, usesMocks } = createApi();
  const friends = createFriends({
    api: friendsApi,
    usesMocks,
    store,
    toaster,
    mount: requireElement('toolbar', HTMLDivElement),
    onOpenChange: block('friends'),
  });

  const toggles = createToggles(store, requireElement('toolbar', HTMLDivElement));
  // Browsers only allow sound after a click or key press, so a saved "sound on" waits for one
  if (store.getState().settings.sound) {
    const unlock = () => audio.setEnabled(store.getState().settings.sound);
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  }

  const addDemo = () =>
    store.dispatch({ type: 'books/demoAdded', ...createDemoLibrary(new Date()) });

  const creator = createCharacterCreator({
    onOpenChange: block('creator'),
    onSubmit: ({ name, appearance, mode }) => {
      if (mode === 'create') {
        store.dispatch({
          type: 'profile/created',
          name,
          appearance,
          createdAt: new Date().toISOString(),
        });
        addDemo(); // a few classics so the village is not empty
        toaster.show(`Welcome to the village, ${name}!`, 'success');
        void villagers.welcome();
      } else {
        store.dispatch({ type: 'profile/updated', name, appearance });
        toaster.show('Your look is saved.', 'success');
      }
    },
  });
  function openCreator(mode: 'create' | 'edit') {
    const { profile, inventory } = store.getState();
    creator.open(mode, { name: profile.name, appearance: profile.appearance }, inventory.owned);
  }

  createSettings({
    store,
    saves,
    toaster,
    mount: requireElement('toolbar', HTMLDivElement),
    onOpenChange: block('settings'),
    // Simplest safe way to start over with new data: reload the page
    onGameReplaced: () => window.location.reload(),
    onEditCharacter: () => openCreator('edit'),
    onAddDemo: addDemo,
  });

  // ---- React to every change in the game state -----------------------------------------
  const npcIds = Object.keys(NPCS) as NpcId[];
  function syncWorld() {
    const state = store.getState();
    const now = new Date();
    hud.update(state, now);
    document.body.dataset.theme = state.inventory.theme;
    game.setNpcAlerts(Object.fromEntries(npcIds.map((id) => [id, npcAlert(id, state, now)])));
  }

  /** A new level: add the reward classic(s), open zones, celebrate. */
  function celebrate(from: number, to: number) {
    const now = new Date();
    const known = new Set(store.getState().books.map((b) => b.id));
    for (let level = from + 1; level <= to; level++) {
      const reward = rewardBookForLevel(level);
      if (reward && !known.has(reward.id)) {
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
    const info = levelFromXp(store.getState().progress.xp);
    levelUp.show(to, {
      book: rewardBookForLevel(to) ?? null,
      zones: ZONES.filter((z) => z.level > from && z.level <= to),
      xpToNext: info.needed - info.current,
    });
  }

  /** New badges are saved once and announced. */
  function checkAchievements() {
    const fresh = newAchievements(store.getState(), new Date());
    if (!fresh.length) return;
    store.dispatch({ type: 'achievements/unlocked', ids: fresh, at: new Date().toISOString() });
    for (const id of fresh) {
      const badge = ACHIEVEMENTS.find((a) => a.id === id);
      if (badge)
        toaster.show(`Badge earned: ${badge.name}. See it in the quest log (J).`, 'success');
    }
  }

  store.subscribe((state, previous) => {
    game.setLevel(currentLevel());
    if (state.settings !== previous.settings) {
      toggles.update();
      game.setNight(state.settings.theme === 'night');
      if (state.settings.sound !== previous.settings.sound) audio.setEnabled(state.settings.sound);
    }
    const finished = state.books.filter((b) => b.status === 'finished').length;
    game.setReading(Math.min(MAX_LAMPS, finished), finished);
    if (state.inventory !== previous.inventory)
      game.setInventory(state.inventory.owned, state.inventory.petAccessory);
    if (state.profile.appearance !== previous.profile.appearance)
      game.setAppearance(state.profile.appearance);
    if (state.progress.level > previous.progress.level && previous.profile.createdAt) {
      celebrate(previous.progress.level, state.progress.level);
    }
    syncWorld();
    // Only after the character exists, so nothing is announced behind the creator
    if (state.profile.createdAt) checkAchievements();
  });
  syncWorld();
  if (store.getState().profile.createdAt) checkAchievements();

  // ---- First visit: the traveler must be created before playing -----------------------
  if (!store.getState().profile.createdAt) openCreator('create');

  // ---- Save right away when the tab is hidden or closed ----------------------------------
  const flush = () => void saves.flush();
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });

  // During development Vite reloads modules; stop the old game so two never run at once
  import.meta.hot?.dispose(() => {
    game.destroy();
    saves.destroy();
    window.removeEventListener('pagehide', flush);
  });
}

void start();

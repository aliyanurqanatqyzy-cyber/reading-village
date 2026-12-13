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

import { createApi } from './api/index.js';
import { createDemoLibrary } from './content/demo-books.js';
import { NPCS, type NpcId } from './content/npcs.js';
import { rewardBookForLevel } from './content/reward-books.js';
import { npcAlert } from './core/rules/quests.js';
import { SPECIALS, isSpecialUsed, specialPeriod, type SpecialId } from './core/rules/specials.js';
import { quoteOfTheDay } from './ui/panels/places.js';
import { levelFromXp } from './core/rules/xp.js';
import type { GameState } from './core/types.js';
import { createGame } from './game/engine.js';
import { ZONES } from './game/map.js';
import { getSeason } from './game/season.js';
import { bootApp, requireElement } from './app/boot.js';
import { watchProgression } from './app/progression.js';
import { createCharacterCreator } from './ui/character-creator.js';
import { createAudio } from './ui/audio.js';
import { createDialogue, type DialogueLine } from './ui/dialogue.js';
import { createEmoteWheel } from './ui/emote-wheel.js';
import { createToggles } from './ui/toggles.js';
import { createTouchControls } from './ui/touch.js';
import { el } from './ui/dom.js';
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
import { createVillagers } from './ui/villagers.js';

async function start() {
  const params = new URLSearchParams(window.location.search);
  // ?debug shows the frame rate; ?debug=collisions also paints solid tiles red
  const debug = params.has('debug');
  const showCollisions = params.get('debug') === 'collisions';
  const { store, saves, toaster, dispose } = await bootApp();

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
    litLamps: Math.min(MAX_LAMPS, countFinished(store.getState())),
    finishedBooks: countFinished(store.getState()),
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
    // On touch screens, "Press E" becomes "Tap Use"
    onHint: (text) =>
      hint.show(touch?.active ? (text?.replace('Press E', 'Tap Use') ?? null) : text),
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
      await dialogue.say([alreadyUsedLine(what)]);
      return;
    }
    await dialogue.say(specialLines(what, now));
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

  const touch = createTouchControls(stage, {
    move: (x, y) => game.setVirtualMove(x, y),
    use: () => game.interact(),
    quests: () => questLog.open(),
    map: () => openMap(),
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

  const toolbar = requireElement('toolbar', HTMLDivElement);
  const { friends: friendsApi, usesMocks } = createApi();
  const friends = createFriends({
    api: friendsApi,
    usesMocks,
    store,
    toaster,
    mount: toolbar,
    onOpenChange: block('friends'),
  });

  const toggles = createToggles(store, toolbar);
  toolbar.append(
    el(
      'a',
      { class: 'icon-btn', href: `${import.meta.env.BASE_URL}simple.html` },
      'Skip the village',
    ),
  );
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
        void saves.flush(); // save the new character right away, not after the usual short wait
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
    mount: toolbar,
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

  /** A new level: open zones and celebrate (the reward books are added by watchProgression). */
  function celebrate(from: number, to: number) {
    const info = levelFromXp(store.getState().progress.xp);
    levelUp.show(to, {
      book: rewardBookForLevel(to) ?? null,
      zones: ZONES.filter((z) => z.level > from && z.level <= to),
      xpToNext: info.needed - info.current,
    });
  }

  watchProgression({
    store,
    saves,
    toaster,
    onLevelUp: celebrate,
    // Only after the character exists, so nothing is announced behind the creator
    ready: () => store.getState().profile.createdAt !== null,
  });

  store.subscribe((state, previous) => {
    game.setLevel(currentLevel());
    if (state.settings !== previous.settings) {
      toggles.update();
      game.setNight(state.settings.theme === 'night');
      if (state.settings.sound !== previous.settings.sound) audio.setEnabled(state.settings.sound);
    }
    const finished = countFinished(state);
    game.setReading(Math.min(MAX_LAMPS, finished), finished);
    if (state.inventory !== previous.inventory)
      game.setInventory(state.inventory.owned, state.inventory.petAccessory);
    if (state.profile.appearance !== previous.profile.appearance)
      game.setAppearance(state.profile.appearance);
    syncWorld();
  });
  syncWorld();

  // ---- First visit: the traveler must be created before playing -----------------------
  if (!store.getState().profile.createdAt) openCreator('create');

  // During development Vite reloads modules; stop the old game so two never run at once
  import.meta.hot?.dispose(() => {
    game.destroy();
    dispose();
  });
}

/** What the fountain or the chest says when it has already been used. */
function alreadyUsedLine(what: SpecialId): DialogueLine {
  if (what === 'fountain') {
    return {
      speaker: 'Wishing fountain',
      text: 'The water is calm. You already made a wish today. Come back tomorrow!',
    };
  }
  return { speaker: 'Old chest', text: 'Only a few rose petals are left inside.' };
}

/** What the fountain (a wish and the quote of the day) or the chest says when used. */
function specialLines(what: SpecialId, now: Date): DialogueLine[] {
  if (what === 'fountain') {
    const quote = quoteOfTheDay(now);
    return [
      { speaker: 'Wishing fountain', text: 'You make a wish. The water sparkles and whispers…' },
      {
        speaker: 'Wishing fountain',
        text: quote?.text ?? '',
        ...(quote?.source ? { source: quote.source } : {}),
      },
    ];
  }
  return [
    {
      speaker: 'Old chest',
      text: 'The lid creaks open. Inside: a golden bookmark, a pressed rose and a heap of coins!',
    },
  ];
}

function countFinished(state: GameState): number {
  return state.books.filter((b) => b.status === 'finished').length;
}

void start();

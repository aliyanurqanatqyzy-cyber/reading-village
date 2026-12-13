import type { Appearance } from '../core/types.js';
import { createCamera, updateCamera } from './camera.js';
import { createCollisionWorld, type CollisionWorld } from './collision.js';
import { TILE } from './constants.js';
import { buildFog } from './fog.js';
import { createLighting } from './lighting.js';
import { buildMinimapBase, drawMinimap } from './minimap.js';
import { buildBookmarkSprite, buildEmoteSprites, type EmoteKind } from './emotes.js';
import { BOOKMARKS, type BookmarkSpot } from '../content/bookmarks.js';
import type { WorldLook } from './world-art.js';
import { createInput } from './input.js';
import { buildRoomArt } from './interior-art.js';
import {
  EXIT_MAT,
  ROOMS,
  ROOM_COLS,
  ROOM_ROWS,
  ROOM_SPAWN,
  roomBlocked,
  useSpot,
  type PanelId,
} from './interiors.js';
import { createLoop } from './loop.js';
import { buildPetFrames, createPet, createTrail, updatePet } from './pet.js';
import { buildNpcArt, createNpcs, drawNpc, updateNpcs, type Alert } from './npc.js';
import type { NpcId } from '../content/npcs.js';
import {
  T,
  computeLockMask,
  createVillageMap,
  zoneById,
  type Building,
  type BuildingId,
} from './map.js';
import { WORLD_PALETTES } from './palette.js';
import { createWeather } from './particles.js';
import { buildPlayerFrames } from './player-art.js';
import { createPlayer, updatePlayer } from './player.js';
import { createRenderer } from './renderer.js';
import type { Direction, Drawable, PlacedSprite, Point, Rect, Season, Sprite } from './types.js';
import { createWorldArt } from './world-art.js';

/** How often the game reports the player's position (for saving). */
const REPORT_POSITION_EVERY = 1; // seconds
/** A lilac-blue mist: it stands out from snow in winter and from grass in summer. */
const FOG_TINT = '#DCE2F4';
/** Seconds for each half of the fade when walking through a door. */
const FADE_TIME = 0.18;

/** Something the player can read or use when standing close to it. */
interface Spot {
  x: number;
  y: number;
  radius: number;
  /** Text shown while the player is close; null hides the hint. */
  hint(): string | null;
  /** What E does here. Undefined means it is only for reading. */
  use?: () => void;
}

/** A place the player can be in: the village or one room. */
interface SceneState {
  id: 'village' | BuildingId;
  ground: HTMLCanvasElement;
  props: PlacedSprite[];
  overlay: HTMLCanvasElement | null;
  world: CollisionWorld;
  background: string;
  spots: Spot[];
  /** Stepping here leaves the room. */
  exit: Rect | null;
}

export interface GameOptions {
  season: Season;
  debug?: boolean;
  fpsElement?: HTMLElement | null;
  /** Where to place the player, for example from a save. Ignored if that spot is blocked. */
  startPosition?: Point | null;
  /** The player's level decides which zones are open. */
  level: number;
  appearance: Appearance;
  /** Shop items the player owns (cabin decorations show up in the room). */
  owned: readonly string[];
  petAccessory: string | null;
  onPlayerMoved?: (position: Point) => void;
  /** Called with a short text when the player stands near something to read or use, or null. */
  onHint?: (text: string | null) => void;
  /** The player walked into a building. */
  onEnterBuilding?: (building: BuildingId) => void;
  /** The player used something that opens a panel (furniture or the market stall). */
  onOpenPanel?: (panel: PanelId, building: BuildingId | null) => void;
  /** The player pressed E next to a villager. */
  onTalk?: (npc: NpcId) => void;
  /** The player pressed J. */
  onQuestLog?: () => void;
  /** The player pressed F. */
  onFriends?: () => void;
  /** The player used the wishing fountain or the secret chest. */
  onSpecial?: (what: 'fountain' | 'chest') => void;
  /** The player pressed M (map) or Q (emotes). */
  onMap?: () => void;
  onEmotes?: () => void;
  /** A footstep, for sound. */
  onStep?: () => void;
  /** The player walked over a hidden bookmark. */
  onBookmark?: (id: string) => void;
  foundBookmarks: readonly string[];
  /** Lamps lit (one per finished book) and milestone decorations. */
  litLamps: number;
  finishedBooks: number;
  night: boolean;
  /** Canvas for the small map in the corner. */
  minimap?: HTMLCanvasElement | null;
}

export interface Game {
  /** Turns keyboard control off while a modal is open. */
  setInputEnabled(enabled: boolean): void;
  /** Opens or closes zones for a new level (gates, fog, collisions). */
  setLevel(level: number): void;
  /** Lights lamps and adds milestone decorations as books are finished. */
  setReading(litLamps: number, finishedBooks: number): void;
  setNight(night: boolean): void;
  setFoundBookmarks(ids: readonly string[]): void;
  /** Shows a little bubble above the player. */
  emote(kind: EmoteKind): void;
  /** The same as pressing E: use whatever is nearby (for the touch "Use" button). */
  interact(): void;
  /** Movement from the on-screen joystick. */
  setVirtualMove(x: number, y: number): void;
  /** Fast travel to the doorstep of a building. Returns false if its zone is locked. */
  travelTo(building: BuildingId): boolean;
  /** Where the player is in the village (the doorstep when inside a building). */
  villagePosition(): Point;
  /** Redraws the player with a new look. */
  setAppearance(appearance: Appearance): void;
  /** Walks the player out of the building they are in (if any). */
  leaveBuilding(): void;
  /** Shows "!" above villagers who have news or a reward. */
  setNpcAlerts(alerts: Partial<Record<NpcId, Alert>>): void;
  /** Updates bought decorations (the cabin is redrawn) and the fox's accessory. */
  setInventory(owned: readonly string[], petAccessory: string | null): void;
  /** For tests and debugging: where the player is, and a way to jump in the village. */
  debugInfo(): { scene: string; x: number; y: number };
  teleport(x: number, y: number): void;
  destroy(): void;
}

/** Starts the game on a canvas. */
export function createGame(canvas: HTMLCanvasElement, options: GameOptions): Game {
  const { season, debug = false, fpsElement = null, startPosition = null, appearance } = options;
  const palette = WORLD_PALETTES[season];
  const map = createVillageMap({ season });
  const art = createWorldArt(map, palette);
  const renderer = createRenderer(canvas);
  const input = createInput(window);
  const camera = createCamera();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let level = options.level;
  let look: WorldLook = { level, litLamps: options.litLamps, finishedBooks: options.finishedBooks };
  let night = options.night;
  const lighting = createLighting();
  let lights = art.lightsFor(look.litLamps);
  let found = new Set(options.foundBookmarks);
  let minimapBase = options.minimap ? buildMinimapBase(map, palette, level) : null;
  const minimapCtx = options.minimap?.getContext('2d') ?? null;
  const emoteSprites = buildEmoteSprites();
  let emote: { kind: EmoteKind; until: number } | null = null;
  let clock = 0;
  let playerFrames = buildPlayerFrames(appearance);
  let owned = new Set(options.owned);
  let petFrames = buildPetFrames(options.petAccessory);

  // ---- The village scene ---------------------------------------------------
  const villageWorld = createCollisionWorld(map);
  villageWorld.setLocked(computeLockMask(map, level));

  const village: SceneState = {
    id: 'village',
    ground: art.ground,
    props: art.propsFor(look),
    overlay: buildFog(map, level, FOG_TINT),
    world: villageWorld,
    background: palette.waterDark,
    exit: null,
    spots: [
      // Signs tell the player which level opens the way
      ...map.signs.map((sign): Spot => {
        const zone = zoneById(sign.leadsTo);
        return {
          x: sign.x,
          y: sign.y,
          radius: 26,
          hint: () =>
            level >= zone.level
              ? `This way to ${zone.name}`
              : `${zone.name} opens at level ${zone.level}`,
        };
      }),
      // Places in the outer zones
      {
        ...map.spots.fountain,
        radius: 24,
        hint: () => 'Press E to make a wish',
        use: () => options.onSpecial?.('fountain'),
      },
      {
        ...map.spots.lookout,
        radius: 20,
        hint: () => 'Press E to look out over the village',
        use: () => options.onOpenPanel?.('lookout', null),
      },
      {
        ...map.spots.chest,
        radius: 18,
        hint: () => 'Press E to open the old chest',
        use: () => options.onSpecial?.('chest'),
      },
      // The market stall on the square
      {
        x: 54 * TILE,
        y: 40 * TILE + 8,
        radius: 22,
        hint: () => 'Press E to browse the market stall',
        use: () => options.onOpenPanel?.('shop', null),
      },
      // Doors
      ...map.buildings.map((b): Spot => ({
        x: b.door.x,
        y: b.door.y + 8,
        radius: 14,
        hint: () => `Press E to enter ${b.name}`,
        use: () => goInside(b),
      })),
    ],
  };

  // ---- Rooms, built the first time the player walks in ----------------------
  const rooms = new Map<BuildingId, SceneState>();

  function roomScene(building: Building): SceneState {
    const cached = rooms.get(building.id);
    if (cached) return cached;
    const room = ROOMS[building.id];
    const roomArt = buildRoomArt(room, palette, owned);
    const scene: SceneState = {
      id: building.id,
      ground: roomArt.ground,
      props: roomArt.props,
      overlay: null,
      world: createCollisionWorld({
        cols: ROOM_COLS,
        rows: ROOM_ROWS,
        blocked: roomBlocked(room, owned),
        rects: [],
      }),
      background: '#1D2B4F',
      exit: EXIT_MAT,
      spots: room.furniture.flatMap((item): Spot[] => {
        const use = item.use;
        if (!use) return [];
        const { x, y } = useSpot(item);
        return [
          {
            x,
            y,
            radius: Math.max(16, (item.w * TILE) / 2),
            hint: () => `Press E to ${use.verb}`,
            use: () => options.onOpenPanel?.(use.panel, building.id),
          },
        ];
      }),
    };
    rooms.set(building.id, scene);
    return scene;
  }

  // ---- Player ----------------------------------------------------------------
  // A saved position may be inside something new (the map changes between versions)
  const start =
    startPosition && !villageWorld.isBlocked(startPosition.x - 5, startPosition.y - 5, 10, 5)
      ? startPosition
      : map.spawn;
  const player = createPlayer(start.x, start.y);
  let scene = village;
  /** The door we came in through, to come back out in front of it. */
  let insideOf: Building | null = null;

  const playerDrawable: Drawable = {
    sortY: player.y,
    draw(ctx) {
      const frame = playerFrames[player.direction][player.frame];
      if (!frame) return;
      drawSprite(ctx, frame, player.x, player.y);
      if (emote && clock < emote.until) {
        const bubble = emoteSprites[emote.kind];
        const bob = reducedMotion ? 0 : Math.round(Math.sin(clock * 6));
        ctx.drawImage(
          bubble.canvas,
          Math.round(player.x - bubble.anchorX),
          Math.round(player.y - frame.anchorY - bubble.height + bob),
        );
      }
    },
  };

  // ---- Villagers (outdoors only) ----------------------------------------------------
  const npcs = createNpcs();
  const npcArt = buildNpcArt();
  const npcDrawables: Drawable[] = npcs.map((npc) => ({
    get sortY() {
      return npc.y + (npc.def.kind === 'owl' ? 1 : 0); // the owl sits in front of its perch
    },
    draw: (ctx) => drawNpc(ctx, npc, npcArt, reducedMotion),
  }));
  const talkSpots: Spot[] = npcs.map((npc) => ({
    get x() {
      return npc.x;
    },
    get y() {
      return npc.y;
    },
    radius: 22,
    hint: () => `Press E to talk to ${npc.def.name}`,
    use: () => options.onTalk?.(npc.def.id),
  }));
  village.spots.push(...talkSpots);

  // ---- Biscuit the fox follows the player everywhere ----------------------------------
  const trail = createTrail();
  trail.reset(player);
  const pet = createPet(player);
  const petDrawable: Drawable = {
    get sortY() {
      return pet.y;
    },
    draw(ctx) {
      const frame = petFrames[pet.direction][pet.frame === 1 ? 1 : 0];
      drawSprite(ctx, frame, pet.x, pet.y);
    },
  };

  // Hidden bookmarks glint on the ground until they are picked up
  const bookmarkSprite = buildBookmarkSprite();
  const bookmarkDrawables: Drawable[] = BOOKMARKS.map((b) => {
    const { x, y } = bookmarkPosition(b);
    return {
      sortY: y,
      draw(ctx) {
        if (found.has(b.id)) return;
        const bob = reducedMotion ? 0 : Math.round(Math.sin(clock * 3 + b.col) * 1.5);
        drawSprite(ctx, bookmarkSprite, x, y + bob);
        if (!reducedMotion && Math.sin(clock * 4 + b.row) > 0.85) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(x + 3, y - 12 + bob, 1, 3); // a little sparkle
          ctx.fillRect(x + 2, y - 11 + bob, 3, 1);
        }
      },
    };
  });
  const outdoorEntities = [playerDrawable, petDrawable, ...npcDrawables, ...bookmarkDrawables];
  const indoorEntities = [playerDrawable, petDrawable];

  // ---- Moving between scenes, with a short fade --------------------------------
  let fade = 0;
  let fading: { phase: 'out' | 'in'; then?: () => void } | null = null;

  function transition(swap: () => void) {
    if (fading) return;
    if (reducedMotion) {
      swap();
      return;
    }
    fading = { phase: 'out', then: swap };
  }

  function moveTo(next: SceneState, position: Point, facing: Direction) {
    scene = next;
    player.x = position.x;
    player.y = position.y;
    player.direction = facing;
    camera.ready = false; // jump the camera instead of sliding across
    // The fox comes along, just behind the player
    trail.reset(player);
    pet.x = player.x + (facing === 'up' ? 0 : -10);
    pet.y = player.y + (facing === 'up' ? 10 : 0);
    shownHint = undefined;
  }

  function goInside(building: Building) {
    transition(() => {
      insideOf = building;
      moveTo(roomScene(building), ROOM_SPAWN, 'up');
      options.onEnterBuilding?.(building.id);
    });
  }

  /** Fades to the village, standing in front of the building's door. */
  function goToDoorstep(building: Building) {
    transition(() => {
      insideOf = null;
      moveTo(village, doorstep(building), 'down');
    });
  }

  function goOutside() {
    if (insideOf) goToDoorstep(insideOf);
  }

  // ---- Hints and the E key -------------------------------------------------------
  let shownHint: string | null | undefined;
  let nearest: Spot | null = null;

  function updateSpots() {
    nearest = null;
    let best = Infinity;
    for (const spot of scene.spots) {
      const d = Math.hypot(spot.x - player.x, spot.y - player.y);
      if (d <= spot.radius && d < best) {
        best = d;
        nearest = spot;
      }
    }
    const text = nearest?.hint() ?? null;
    if (text !== shownHint) {
      shownHint = text;
      options.onHint?.(text);
    }
  }

  function useNearest() {
    if (!fading) nearest?.use?.();
  }

  input.onAction('interact', useNearest);
  input.onAction('quests', () => options.onQuestLog?.());
  input.onAction('friends', () => options.onFriends?.());
  input.onAction('map', () => options.onMap?.());
  input.onAction('emotes', () => options.onEmotes?.());

  // ---- Weather (only outdoors) ------------------------------------------------------
  const weather = createWeather({
    season,
    reducedMotion,
    isWater: (x, y) => map.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) === T.WATER,
  });
  const outdoorEffects = [weather];
  const noEffects: never[] = [];
  const viewRect = { x: 0, y: 0, w: 0, h: 0 }; // reused every frame

  // ---- Loop ----------------------------------------------------------------------------
  let fpsFrames = 0;
  let fpsTime = 0;
  let reportTimer = 0;

  /** Darkens, swaps the scene at full black, then brightens again. */
  function updateFade(dt: number) {
    if (!fading) return;
    fade += (fading.phase === 'out' ? dt : -dt) / FADE_TIME;
    if (fading.phase === 'out' && fade >= 1) {
      fade = 1;
      fading.then?.();
      fading = { phase: 'in' };
    } else if (fading.phase === 'in' && fade <= 0) {
      fade = 0;
      fading = null;
    }
  }

  function updateVillage(dt: number) {
    updateNpcs(npcs, dt, player, reducedMotion);
    viewRect.x = camera.x;
    viewRect.y = camera.y;
    viewRect.w = renderer.view.width;
    viewRect.h = renderer.view.height;
    weather.update(dt, viewRect);
    collectBookmarks();
    reportTimer += dt;
    if (options.onPlayerMoved && reportTimer >= REPORT_POSITION_EVERY) {
      reportTimer = 0;
      options.onPlayerMoved({ x: Math.round(player.x), y: Math.round(player.y) });
    }
  }

  function collectBookmarks() {
    for (const bookmark of BOOKMARKS) {
      if (found.has(bookmark.id)) continue;
      const { x, y } = bookmarkPosition(bookmark);
      if (Math.abs(x - player.x) < 10 && Math.abs(y - player.y) < 10) {
        found.add(bookmark.id);
        options.onBookmark?.(bookmark.id);
      }
    }
  }

  function updateFps(dt: number) {
    if (!fpsElement) return;
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      fpsElement.textContent = `${Math.round(fpsFrames / fpsTime)} fps`;
      fpsFrames = 0;
      fpsTime = 0;
    }
  }

  function update(dt: number) {
    updateFade(dt);
    clock += dt;
    const move = fading ? { x: 0, y: 0 } : input.getMove();
    const stepBefore = player.frame;
    updatePlayer(player, dt, move, input.isRunning(), scene.world);
    if (player.moving && player.frame !== stepBefore && player.frame % 2 === 1) options.onStep?.();
    playerDrawable.sortY = player.y;
    trail.push(player);
    updatePet(pet, dt, player, trail);
    updateCamera(camera, player, dt, {
      worldW: scene.ground.width,
      worldH: scene.ground.height,
      viewW: renderer.view.width,
      viewH: renderer.view.height,
    });

    if (scene === village) {
      updateVillage(dt);
    } else if (scene.exit && !fading && overlapsFeet(scene.exit, player)) {
      goOutside();
    }

    updateSpots();
    updateFps(dt);
  }

  // At night outdoors: darkness with holes for lights, and the lighthouse beam
  const nightEffect = {
    draw: (ctx: CanvasRenderingContext2D) =>
      lighting.draw(ctx, camera, renderer.view, lights, {
        ...art.lighthouseTop,
        angle: reducedMotion ? 2.4 : clock * 0.7,
        length: 260,
      }),
  };
  const nightEffects = [nightEffect, weather];

  function currentEffects() {
    if (scene !== village) return noEffects;
    return night ? nightEffects : outdoorEffects;
  }

  function render() {
    if (minimapCtx && minimapBase) {
      const where = scene === village ? player : (insideOf?.door ?? player);
      drawMinimap(
        minimapCtx,
        minimapBase,
        where,
        scene === village
          ? { ...camera, width: renderer.view.width, height: renderer.view.height }
          : null,
      );
    }
    renderer.draw({
      camera,
      ground: scene.ground,
      props: scene.props,
      entities: scene === village ? outdoorEntities : indoorEntities,
      overlay: scene.overlay,
      effects: currentEffects(),
      background: scene.background,
      debug: debug ? { world: scene.world, bodies: [player] } : null,
      fade,
    });
  }

  const loop = createLoop({ update, render });
  const onResize = () => renderer.resize();
  window.addEventListener('resize', onResize);
  renderer.resize();
  loop.start();

  return {
    setInputEnabled: (enabled) => input.setEnabled(enabled),
    setAppearance(next) {
      playerFrames = buildPlayerFrames(next);
    },
    leaveBuilding: () => goOutside(),
    setInventory(nextOwned, petAccessory) {
      petFrames = buildPetFrames(petAccessory);
      const next = new Set(nextOwned);
      const decorChanged = [...next].some((id) => id.startsWith('decor-') && !owned.has(id));
      owned = next;
      if (!decorChanged) return;
      // Redraw the cabin; if the player is inside, swap the scene in place
      const inside = scene.id === 'cabin' && insideOf;
      rooms.delete('cabin');
      if (inside) scene = roomScene(insideOf as Building);
    },
    setNpcAlerts(alerts) {
      for (const npc of npcs) npc.alert = alerts[npc.def.id] ?? null;
    },
    debugInfo: () => ({ scene: scene.id, x: Math.round(player.x), y: Math.round(player.y) }),
    teleport(x, y) {
      if (scene !== village) return;
      moveTo(village, { x, y }, player.direction);
    },
    setReading(litLamps, finishedBooks) {
      if (litLamps === look.litLamps && finishedBooks === look.finishedBooks) return;
      look = { ...look, litLamps, finishedBooks };
      village.props = art.propsFor(look);
      lights = art.lightsFor(litLamps);
    },
    setNight(value) {
      night = value;
    },
    setFoundBookmarks(ids) {
      found = new Set(ids);
    },
    emote(kind) {
      emote = { kind, until: clock + 2.5 };
    },
    interact: useNearest,
    setVirtualMove: (x, y) => input.setVirtualMove(x, y),
    travelTo(id) {
      const building = map.buildings.find((b) => b.id === id);
      if (!building || zoneById(building.zone).level > level) return false;
      goToDoorstep(building);
      return true;
    },
    villagePosition: () =>
      scene === village ? { x: player.x, y: player.y } : { ...(insideOf?.door ?? player) },
    setLevel(next) {
      if (next === level) return;
      level = next;
      look = { ...look, level: next };
      village.props = art.propsFor(look);
      if (options.minimap) minimapBase = buildMinimapBase(map, palette, next);
      village.overlay = buildFog(map, next, FOG_TINT);
      villageWorld.setLocked(computeLockMask(map, next));
      shownHint = undefined; // the sign text may have changed
    },
    destroy() {
      loop.destroy();
      input.destroy();
      window.removeEventListener('resize', onResize);
    },
  };
}

/** Draws a sprite with its anchor on (x, y), snapped to whole pixels. */
function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, x: number, y: number): void {
  ctx.drawImage(sprite.canvas, Math.round(x - sprite.anchorX), Math.round(y - sprite.anchorY));
}

/** Where a hidden bookmark lies, in village pixels. */
function bookmarkPosition(spot: BookmarkSpot): Point {
  return { x: spot.col * TILE + 8, y: spot.row * TILE + 12 };
}

/** Just in front of a building's door, where the player appears on leaving. */
function doorstep(building: Building): Point {
  return { x: building.door.x, y: building.door.y + 12 };
}

function overlapsFeet(area: Rect, p: Point): boolean {
  return p.x >= area.x && p.x <= area.x + area.w && p.y >= area.y && p.y <= area.y + area.h;
}

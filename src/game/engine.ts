import { TILE, WORLD_W, WORLD_H } from './constants.js';
import { T, computeLockMask, createVillageMap, zoneById } from './map.js';
import { buildFog } from './fog.js';
import { createWeather } from './particles.js';
import { WORLD_PALETTES } from './palette.js';
import { createCollisionWorld } from './collision.js';
import { createPlayer, updatePlayer } from './player.js';
import { createCamera, updateCamera } from './camera.js';
import { createInput } from './input.js';
import { createLoop } from './loop.js';
import { createRenderer } from './renderer.js';
import { createWorldArt } from './world-art.js';
import { buildPlayerFrames } from './player-art.js';
import type { Appearance } from '../core/types.js';
import type { Drawable, Point, Season } from './types.js';

/** How often the game reports the player's position (for saving). */
const REPORT_POSITION_EVERY = 1; // seconds
/** How close (px) the player must be to a sign to read it. */
const HINT_RADIUS = 26;
/** A lilac-blue mist: it stands out from snow in winter and from grass in summer. */
const FOG_TINT = '#DCE2F4';

export interface GameOptions {
  season: Season;
  debug?: boolean;
  fpsElement?: HTMLElement | null;
  /** Where to place the player, for example from a save. Ignored if that spot is blocked. */
  startPosition?: Point | null;
  /** The player's level decides which zones are open. */
  level: number;
  appearance: Appearance;
  onPlayerMoved?: (position: Point) => void;
  /** Called with a short text when the player stands near something to read, or null. */
  onHint?: (text: string | null) => void;
}

export interface Game {
  /** Turns keyboard control off while a modal is open. */
  setInputEnabled(enabled: boolean): void;
  /** Opens or closes zones for a new level (gates, fog, collisions). */
  setLevel(level: number): void;
  /** Redraws the player with a new look. */
  setAppearance(appearance: Appearance): void;
  destroy(): void;
}

/** Starts the game on a canvas. */
export function createGame(
  canvas: HTMLCanvasElement,
  {
    season,
    debug = false,
    fpsElement = null,
    startPosition = null,
    level,
    appearance,
    onPlayerMoved,
    onHint,
  }: GameOptions,
): Game {
  const palette = WORLD_PALETTES[season];
  const map = createVillageMap({ season });
  const art = createWorldArt(map, palette);
  const world = createCollisionWorld(map);

  let playerFrames = buildPlayerFrames(appearance);
  let props = art.propsForLevel(level);
  let fog = buildFog(map, level, FOG_TINT);
  let currentLevel = level;
  world.setLocked(computeLockMask(map, level));

  // A saved position may be inside something new (the map changes between versions)
  const start =
    startPosition && !world.isBlocked(startPosition.x - 5, startPosition.y - 5, 10, 5)
      ? startPosition
      : map.spawn;
  const player = createPlayer(start.x, start.y);
  const camera = createCamera();
  const input = createInput(window);
  const renderer = createRenderer(canvas);
  const weather = createWeather({
    season,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    isWater: (x, y) => map.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) === T.WATER,
  });
  const effects = [weather];
  const viewRect = { x: 0, y: 0, w: 0, h: 0 }; // reused every frame

  // The player is drawn through a tiny object that the renderer sorts with the props
  const playerDrawable: Drawable = {
    sortY: player.y,
    draw(ctx) {
      const frame = playerFrames[player.direction][player.frame];
      if (!frame) return;
      ctx.drawImage(
        frame.canvas,
        Math.round(player.x - frame.anchorX),
        Math.round(player.y - frame.anchorY),
      );
    },
  };
  const entities = [playerDrawable];

  // Signs tell the player which level opens the way
  const hints = map.signs.map((sign) => ({ x: sign.x, y: sign.y, zone: zoneById(sign.leadsTo) }));
  let shownHint: string | null = null;

  function updateHint() {
    let text: string | null = null;
    for (const hint of hints) {
      if (Math.abs(hint.x - player.x) > HINT_RADIUS || Math.abs(hint.y - player.y) > HINT_RADIUS)
        continue;
      text =
        currentLevel >= hint.zone.level
          ? `This way to ${hint.zone.name}`
          : `${hint.zone.name} opens at level ${hint.zone.level}`;
      break;
    }
    if (text !== shownHint) {
      shownHint = text;
      onHint?.(text);
    }
  }
  const debugInfo = debug ? { world, bodies: [player] } : null;

  let fpsFrames = 0;
  let fpsTime = 0;
  let reportTimer = 0;

  function update(dt: number) {
    updatePlayer(player, dt, input.getMove(), input.isRunning(), world);
    playerDrawable.sortY = player.y;
    updateCamera(camera, player, dt, {
      worldW: WORLD_W,
      worldH: WORLD_H,
      viewW: renderer.view.width,
      viewH: renderer.view.height,
    });

    viewRect.x = camera.x;
    viewRect.y = camera.y;
    viewRect.w = renderer.view.width;
    viewRect.h = renderer.view.height;
    weather.update(dt, viewRect);
    updateHint();

    reportTimer += dt;
    if (onPlayerMoved && reportTimer >= REPORT_POSITION_EVERY) {
      reportTimer = 0;
      onPlayerMoved({ x: Math.round(player.x), y: Math.round(player.y) });
    }

    if (fpsElement) {
      fpsFrames++;
      fpsTime += dt;
      if (fpsTime >= 0.5) {
        fpsElement.textContent = `${Math.round(fpsFrames / fpsTime)} fps`;
        fpsFrames = 0;
        fpsTime = 0;
      }
    }
  }

  function render() {
    renderer.draw({
      camera,
      ground: art.ground,
      props,
      entities,
      overlay: fog,
      effects,
      background: palette.waterDark,
      debug: debugInfo,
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
    setLevel(next) {
      if (next === currentLevel) return;
      currentLevel = next;
      props = art.propsForLevel(next);
      fog = buildFog(map, next, FOG_TINT);
      world.setLocked(computeLockMask(map, next));
      shownHint = null; // the sign text may have changed
    },
    destroy() {
      loop.destroy();
      input.destroy();
      window.removeEventListener('resize', onResize);
    },
  };
}

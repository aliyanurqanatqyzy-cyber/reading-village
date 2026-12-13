import { TILE, WORLD_W, WORLD_H } from './constants.js';
import { createVillageMap, type VillageMap } from './map.js';
import { WORLD_PALETTES, type WorldPalette } from './palette.js';
import { createCollisionWorld } from './collision.js';
import { createPlayer, updatePlayer } from './player.js';
import { createCamera, updateCamera } from './camera.js';
import { createInput } from './input.js';
import { createLoop } from './loop.js';
import { createRenderer } from './renderer.js';
import {
  buildGround,
  buildHouse,
  buildLamp,
  buildLighthouse,
  buildPine,
  buildPlayerFrames,
  buildRoundTree,
  buildSnowman,
  type PlayerFrames,
} from './sprites.js';
import type { Drawable, PlacedSprite, Point, Season, Sprite } from './types.js';

/** How often the game reports the player's position (for saving). */
const REPORT_POSITION_EVERY = 1; // seconds

export interface GameOptions {
  season: Season;
  debug?: boolean;
  fpsElement?: HTMLElement | null;
  /** Where to place the player, for example from a save. Ignored if that spot is blocked. */
  startPosition?: Point | null;
  onPlayerMoved?: (position: Point) => void;
}

export interface Game {
  /** Turns keyboard control off while a modal is open. */
  setInputEnabled(enabled: boolean): void;
  destroy(): void;
}

interface WorldArt {
  ground: HTMLCanvasElement;
  props: PlacedSprite[];
  playerFrames: PlayerFrames;
}

/**
 * Pre-draws every sprite and turns map props into drawable items
 * with a fixed screen position and a depth value (sortY).
 */
function createWorldArt(map: VillageMap, palette: WorldPalette): WorldArt {
  const shared = {
    pine: buildPine(palette),
    round: buildRoundTree(palette),
    lamp: buildLamp(palette),
    snowman: buildSnowman(palette),
    lighthouse: buildLighthouse(palette),
  };

  const placeAt = (sprite: Sprite, x: number, y: number, sortY = y): PlacedSprite => ({
    sprite,
    left: Math.round(x - sprite.anchorX),
    top: Math.round(y - sprite.anchorY),
    sortY,
  });

  const props = map.props.map((prop) =>
    placeAt(prop.kind === 'tree' ? shared[prop.variant] : shared[prop.kind], prop.x, prop.y),
  );

  const houses = map.buildings.map((b) =>
    placeAt(buildHouse(b, palette).sprite, b.col * TILE, b.row * TILE, (b.row + b.h) * TILE),
  );

  return {
    ground: buildGround(map, palette),
    props: [...props, ...houses],
    playerFrames: buildPlayerFrames(),
  };
}

/** Starts the game on a canvas. */
export function createGame(
  canvas: HTMLCanvasElement,
  { season, debug = false, fpsElement = null, startPosition = null, onPlayerMoved }: GameOptions,
): Game {
  const palette = WORLD_PALETTES[season];
  const map = createVillageMap({ season });
  const art = createWorldArt(map, palette);
  const world = createCollisionWorld(map);

  // A saved position may be inside something new (the map changes between versions)
  const start =
    startPosition && !world.isBlocked(startPosition.x - 5, startPosition.y - 5, 10, 5)
      ? startPosition
      : map.spawn;
  const player = createPlayer(start.x, start.y);
  const camera = createCamera();
  const input = createInput(window);
  const renderer = createRenderer(canvas);

  // The player is drawn through a tiny object that the renderer sorts with the props
  const playerDrawable: Drawable = {
    sortY: player.y,
    draw(ctx) {
      const frame = art.playerFrames[player.direction][player.frame];
      if (!frame) return;
      ctx.drawImage(
        frame.canvas,
        Math.round(player.x - frame.anchorX),
        Math.round(player.y - frame.anchorY),
      );
    },
  };
  const entities = [playerDrawable];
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
      props: art.props,
      entities,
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
    destroy() {
      loop.destroy();
      input.destroy();
      window.removeEventListener('resize', onResize);
    },
  };
}

import { TILE, WORLD_W, WORLD_H } from './constants.js';
import { createVillageMap } from './map.js';
import { WORLD_PALETTES } from './palette.js';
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
} from './sprites.js';

/**
 * Pre-draws every sprite and turns map props into drawable items
 * with a fixed screen position and a depth value (sortY).
 */
function createWorldArt(map, palette) {
  const shared = {
    pine: buildPine(palette),
    round: buildRoundTree(palette),
    lamp: buildLamp(palette),
    snowman: buildSnowman(palette),
    lighthouse: buildLighthouse(palette),
  };

  const placeAt = (sprite, x, y) => ({
    sprite,
    left: Math.round(x - sprite.anchorX),
    top: Math.round(y - sprite.anchorY),
    sortY: y,
  });

  const props = map.props.map((prop) => {
    const sprite = prop.kind === 'tree' ? shared[prop.variant] : shared[prop.kind];
    return { ...placeAt(sprite, prop.x, prop.y), kind: prop.kind };
  });

  const houses = map.buildings.map((b) => {
    const house = buildHouse(b, palette);
    const item = placeAt(house.sprite, b.col * TILE, b.row * TILE);
    return { ...item, kind: 'building', id: b.id, sortY: (b.row + b.h) * TILE };
  });

  return {
    ground: buildGround(map, palette),
    props: [...props, ...houses],
    playerFrames: buildPlayerFrames(),
  };
}

/**
 * Starts the game on a canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {{ season: string, debug?: boolean, fpsElement?: HTMLElement | null }} options
 */
export function createGame(canvas, { season, debug = false, fpsElement = null }) {
  const palette = WORLD_PALETTES[season];
  const map = createVillageMap({ season });
  const art = createWorldArt(map, palette);
  const world = createCollisionWorld(map);
  const player = createPlayer(map.spawn.x, map.spawn.y);
  const camera = createCamera();
  const input = createInput(window);
  const renderer = createRenderer(canvas);

  // The player is drawn through a tiny object that the renderer sorts with the props
  const playerDrawable = {
    sortY: player.y,
    draw(ctx) {
      const frame = art.playerFrames[player.direction][player.frame];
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

  function update(dt) {
    updatePlayer(player, dt, input.getMove(), input.isRunning(), world);
    playerDrawable.sortY = player.y;
    updateCamera(camera, player, dt, {
      worldW: WORLD_W,
      worldH: WORLD_H,
      viewW: renderer.view.width,
      viewH: renderer.view.height,
    });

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
    destroy() {
      loop.destroy();
      input.destroy();
      window.removeEventListener('resize', onResize);
    },
  };
}

import { TILE } from './constants.js';
import type { MapProp, VillageMap } from './map.js';
import type { WorldPalette } from './palette.js';
import {
  buildGround,
  buildHouse,
  buildLamp,
  buildLighthouse,
  buildPine,
  buildPlayerFrames,
  buildRoundTree,
  buildSapling,
  buildSnowman,
  buildSunflowers,
  buildUmbrella,
  type PlayerFrames,
} from './sprites.js';
import type { PlacedSprite, Sprite } from './types.js';

export interface WorldArt {
  ground: HTMLCanvasElement;
  /** Tall things, each with a fixed position and depth (sortY). */
  props: PlacedSprite[];
  playerFrames: PlayerFrames;
}

/**
 * Pre-draws every sprite once and turns map props into drawable items.
 * Sprites that appear many times (trees, lamps) are drawn once and shared.
 */
export function createWorldArt(map: VillageMap, palette: WorldPalette): WorldArt {
  const roundTrees = palette.roundTrees.map((colors) => buildRoundTree(palette, colors));
  const shared = {
    pine: buildPine(palette),
    lamp: buildLamp(palette),
    snowman: buildSnowman(palette),
    lighthouse: buildLighthouse(palette),
    sunflowers: buildSunflowers(palette),
    umbrella: buildUmbrella(palette),
    sapling: buildSapling(palette),
  };

  const spriteFor = (prop: MapProp): Sprite => {
    if (prop.kind !== 'tree') return shared[prop.kind];
    if (prop.variant === 'pine') return shared.pine;
    return roundTrees[prop.tint % roundTrees.length] ?? shared.pine;
  };

  const placeAt = (sprite: Sprite, x: number, y: number, sortY = y): PlacedSprite => ({
    sprite,
    left: Math.round(x - sprite.anchorX),
    top: Math.round(y - sprite.anchorY),
    sortY,
  });

  const props = map.props.map((prop) => placeAt(spriteFor(prop), prop.x, prop.y));
  const houses = map.buildings.map((b) =>
    placeAt(buildHouse(b, palette).sprite, b.col * TILE, b.row * TILE, (b.row + b.h) * TILE),
  );

  return {
    ground: buildGround(map, palette),
    props: [...props, ...houses],
    playerFrames: buildPlayerFrames(),
  };
}

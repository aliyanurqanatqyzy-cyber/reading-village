import { TILE } from './constants.js';
import { isBarrierOpen, zoneById, type MapProp, type VillageMap } from './map.js';
import type { WorldPalette } from './palette.js';
import {
  buildBarrier,
  buildCafeTable,
  buildChest,
  buildFountain,
  buildRoseArch,
  buildTelescopeStand,
  buildTent,
  buildTrain,
  buildBush,
  buildLevelSign,
  buildMailbox,
  buildNoticeBoard,
  buildPerch,
  buildStall,
  buildWell,
} from './props-art.js';
import {
  buildGround,
  buildHouse,
  buildLamp,
  buildLighthouse,
  buildPine,
  buildRoundTree,
  buildSapling,
  buildSnowman,
  buildSunflowers,
  buildUmbrella,
} from './sprites.js';
import type { PlacedSprite, Sprite } from './types.js';

export interface WorldArt {
  ground: HTMLCanvasElement;
  /** Everything tall that should be drawn at this level, in no particular order. */
  propsForLevel(level: number): PlacedSprite[];
}

const placeAt = (sprite: Sprite, x: number, y: number, sortY = y): PlacedSprite => ({
  sprite,
  left: Math.round(x - sprite.anchorX),
  top: Math.round(y - sprite.anchorY),
  sortY,
});

/**
 * Pre-draws every sprite once and turns map props into drawable items.
 * Sprites that appear many times (trees, lamps) are drawn once and shared.
 */
export function createWorldArt(map: VillageMap, palette: WorldPalette): WorldArt {
  const roundTrees = palette.roundTrees.map((colors) => buildRoundTree(palette, colors));
  const shared: Record<Exclude<MapProp['kind'], 'tree'>, Sprite> & { pine: Sprite } = {
    pine: buildPine(palette),
    lamp: buildLamp(palette),
    snowman: buildSnowman(palette),
    lighthouse: buildLighthouse(palette),
    sunflowers: buildSunflowers(palette),
    umbrella: buildUmbrella(palette),
    sapling: buildSapling(palette),
    noticeBoard: buildNoticeBoard(palette),
    perch: buildPerch(palette),
    well: buildWell(palette),
    stall: buildStall(palette),
    bush: buildBush(palette),
    mailbox: buildMailbox(palette),
    tent: buildTent(palette),
    train: buildTrain(palette),
    fountain: buildFountain(palette),
    cafeTable: buildCafeTable(palette),
    telescopeStand: buildTelescopeStand(palette),
    roseArch: buildRoseArch(palette),
    chest: buildChest(palette),
  };

  const spriteFor = (prop: MapProp): Sprite => {
    if (prop.kind !== 'tree') return shared[prop.kind];
    if (prop.variant === 'pine') return shared.pine;
    return roundTrees[prop.tint % roundTrees.length] ?? shared.pine;
  };

  const staticProps = [
    ...map.props.map((prop) => placeAt(spriteFor(prop), prop.x, prop.y)),
    ...map.buildings.map((b) =>
      placeAt(buildHouse(b, palette).sprite, b.col * TILE, b.row * TILE, (b.row + b.h) * TILE),
    ),
  ];

  const barriers = map.barriers.map((barrier) => {
    const x = barrier.col * TILE;
    const y = barrier.row * TILE;
    // Bridges are walked on, so they sort behind the player; the rest stand up
    const sortY = barrier.kind === 'bridge' ? y : (barrier.row + barrier.h) * TILE - 1;
    const make = (open: boolean) =>
      placeAt(buildBarrier(palette, barrier.kind, barrier.w, barrier.h, open), x, y, sortY);
    return { barrier, open: make(true), closed: make(false) };
  });

  const openSign = buildLevelSign(palette, 0, true);
  const closedSigns = new Map<number, Sprite>();
  const signs = map.signs.map((sign) => {
    const level = zoneById(sign.leadsTo).level;
    if (!closedSigns.has(level)) closedSigns.set(level, buildLevelSign(palette, level, false));
    return {
      level,
      open: placeAt(openSign, sign.x, sign.y),
      closed: placeAt(closedSigns.get(level) as Sprite, sign.x, sign.y),
    };
  });

  return {
    ground: buildGround(map, palette),
    propsForLevel(level) {
      return [
        ...staticProps,
        ...barriers.map((b) => (isBarrierOpen(b.barrier, level) ? b.open : b.closed)),
        ...signs.map((s) => (level >= s.level ? s.open : s.closed)),
      ];
    },
  };
}

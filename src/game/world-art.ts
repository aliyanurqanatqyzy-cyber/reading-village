import { TILE } from './constants.js';
import { isBarrierOpen, zoneById, type MapProp, type VillageMap } from './map.js';
import type { WorldPalette } from './palette.js';
import {
  buildBarrier,
  buildBookStatue,
  buildBunting,
  buildPlanter,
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
import type { Light } from './lighting.js';
import type { PlacedSprite, Sprite } from './types.js';

/** What changes the village's look while playing. */
export interface WorldLook {
  level: number;
  /** Lamps that are lit: one per finished book. */
  litLamps: number;
  finishedBooks: number;
}

export interface WorldArt {
  ground: HTMLCanvasElement;
  /** Light sources for the night: lit lamps, windows, fires and the lighthouse. */
  lightsFor(litLamps: number): Light[];
  /** Where the lighthouse beam starts. */
  lighthouseTop: { x: number; y: number };
  /** Everything tall that should be drawn, in no particular order. */
  propsFor(look: WorldLook): PlacedSprite[];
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
    lamp: buildLamp(palette, false),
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

  const litLamp = buildLamp(palette, true);
  const spriteFor = (prop: MapProp): Sprite => {
    if (prop.kind === 'lamp') return shared.lamp;
    if (prop.kind !== 'tree') return shared[prop.kind];
    if (prop.variant === 'pine') return shared.pine;
    return roundTrees[prop.tint % roundTrees.length] ?? shared.pine;
  };

  const lamps = map.props.flatMap((prop) =>
    prop.kind === 'lamp'
      ? [
          {
            index: prop.lampIndex,
            x: prop.x,
            y: prop.y,
            off: placeAt(shared.lamp, prop.x, prop.y),
            on: placeAt(litLamp, prop.x, prop.y),
          },
        ]
      : [],
  );
  const windowLights: Light[] = [];
  const houses = map.buildings.map((b) => {
    const house = buildHouse(b, palette);
    const placed = placeAt(house.sprite, b.col * TILE, b.row * TILE, (b.row + b.h) * TILE);
    for (const w of house.windows) {
      windowLights.push({
        x: placed.left + w.x + w.w / 2,
        y: placed.top + w.y + w.h / 2,
        radius: 22,
        glow: 0.8,
      });
    }
    return placed;
  });
  const staticProps = [
    ...map.props
      .filter((prop) => prop.kind !== 'lamp')
      .map((prop) => placeAt(spriteFor(prop), prop.x, prop.y)),
    ...houses,
  ];
  const fireLights: Light[] = map.lowProps
    .filter((p) => p.kind === 'campfire')
    .map((p) => ({ x: p.col * TILE + 8, y: p.row * TILE + 6, radius: 56, glow: 1.4 }));
  const lighthouse = map.props.find((p) => p.kind === 'lighthouse');
  const lighthouseTop = { x: lighthouse?.x ?? 0, y: (lighthouse?.y ?? 0) - 80 };

  // Decorations on the square for reading milestones
  const milestones = [
    {
      books: 5,
      placed: [
        placeAt(buildPlanter(palette), 42 * TILE + 8, 38 * TILE + 14),
        placeAt(buildPlanter(palette), 50 * TILE + 8, 38 * TILE + 14),
      ],
    },
    { books: 10, placed: [placeAt(buildBunting(palette), 46 * TILE, 30 * TILE + 2, 30 * TILE)] },
    { books: 25, placed: [placeAt(buildBookStatue(palette), 46 * TILE, 32 * TILE + 14)] },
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
    lighthouseTop,
    lightsFor(litLamps) {
      return [
        ...lamps
          .filter((l) => l.index < litLamps)
          .map((l) => ({ x: l.x, y: l.y - 22, radius: 52, glow: 1 })),
        ...windowLights,
        ...fireLights,
        { ...lighthouseTop, radius: 40, glow: 1.2 },
      ];
    },
    propsFor({ level, litLamps, finishedBooks }) {
      return [
        ...staticProps,
        ...lamps.map((l) => (l.index < litLamps ? l.on : l.off)),
        ...milestones.filter((m) => finishedBooks >= m.books).flatMap((m) => m.placed),
        ...barriers.map((b) => (isBarrierOpen(b.barrier, level) ? b.open : b.closed)),
        ...signs.map((s) => (level >= s.level ? s.open : s.closed)),
      ];
    },
  };
}

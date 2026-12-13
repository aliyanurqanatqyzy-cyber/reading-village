import { TILE, MAP_COLS, MAP_ROWS } from './constants.js';
import { createRng } from './random.js';
import type { Point, Rect, Season } from './types.js';

export type TileType = 0 | 1 | 2 | 3 | 4;
export type BuildingId =
  'cabin' | 'library' | 'bookshelf' | 'clock-tower' | 'observatory' | 'post-office';
export type BuildingStyle = 'gable' | 'tower' | 'dome';

export interface BuildingDef {
  id: BuildingId;
  name: string;
  col: number;
  row: number;
  w: number;
  h: number;
  style: BuildingStyle;
  roof: string;
  wall: string;
  doorColor: string;
}

export interface Building extends BuildingDef {
  door: Point;
}

export type MapProp =
  | { kind: 'lamp'; x: number; y: number; lampIndex: number }
  | { kind: 'tree'; variant: 'pine' | 'round'; tint: number; x: number; y: number }
  | {
      kind: 'snowman' | 'lighthouse' | 'sunflowers' | 'umbrella' | 'sapling';
      x: number;
      y: number;
    };

export interface LowProp {
  kind: 'bench' | 'campfire' | 'tulips' | 'pumpkins' | 'shells' | 'leafPile' | 'snowPile';
  col: number;
  row: number;
}

export interface VillageMap {
  cols: number;
  rows: number;
  tiles: Uint8Array;
  blocked: Uint8Array;
  buildings: Building[];
  fences: Array<{ col: number; row: number }>;
  props: MapProp[];
  lowProps: LowProp[];
  rects: Rect[];
  spawn: Point;
  tileAt(col: number, row: number): number;
}

type Tile = readonly [col: number, row: number];

/** Ground tile types. */
export const T = Object.freeze({ GRASS: 0, PATH: 1, PLAZA: 2, SAND: 3, WATER: 4 } as const);

/**
 * The six buildings. `col/row/w/h` is the footprint in tiles (the part you cannot walk through).
 * All widths are even so the door sits exactly in the middle.
 */
export const BUILDINGS: readonly BuildingDef[] = Object.freeze([
  {
    id: 'cabin',
    name: 'My Cabin',
    col: 4,
    row: 25,
    w: 6,
    h: 5,
    style: 'gable',
    roof: '#E84A8A',
    wall: '#FFF1DC',
    doorColor: '#18B892',
  },
  {
    id: 'library',
    name: 'Library',
    col: 4,
    row: 13,
    w: 8,
    h: 6,
    style: 'gable',
    roof: '#3D7BF0',
    wall: '#F6EDDF',
    doorColor: '#FFC933',
  },
  {
    id: 'bookshelf',
    name: 'Bookshelf Hall',
    col: 47,
    row: 13,
    w: 8,
    h: 6,
    style: 'gable',
    roof: '#FF8A3D',
    wall: '#FFEBD3',
    doorColor: '#3D7BF0',
  },
  {
    id: 'clock-tower',
    name: 'Clock Tower',
    col: 44,
    row: 2,
    w: 4,
    h: 8,
    style: 'tower',
    roof: '#18B892',
    wall: '#EFE8DC',
    doorColor: '#E84A8A',
  },
  {
    id: 'observatory',
    name: 'Stats Observatory',
    col: 9,
    row: 3,
    w: 8,
    h: 6,
    style: 'dome',
    roof: '#6C5CE7',
    wall: '#EEF0F8',
    doorColor: '#FFC933',
  },
  {
    id: 'post-office',
    name: 'Post Office',
    col: 49,
    row: 25,
    w: 6,
    h: 5,
    style: 'gable',
    roof: '#F2453D',
    wall: '#FFF4E8',
    doorColor: '#2E6BE6',
  },
]);

/** 24 lamp posts. Every finished book will light one of them (in a later step). */
const LAMP_TILES: readonly Tile[] = [
  // top path
  [14, 12],
  [22, 12],
  [37, 12],
  [42, 12],
  // main path
  [10, 22],
  [16, 22],
  [21, 22],
  [38, 22],
  [43, 22],
  [55, 22],
  // lower path
  [14, 30],
  [18, 30],
  [24, 30],
  [35, 30],
  [41, 30],
  [45, 30],
  // center road
  [28, 13],
  [31, 13],
  [28, 28],
  [31, 28],
  // plaza corners
  [25, 17],
  [34, 17],
  [25, 24],
  [34, 24],
];

const BENCH_TILES: readonly Tile[] = [
  [22, 18],
  [37, 18],
  [20, 35],
];
const CAMPFIRE_TILE: Tile = [12, 36];
const SNOWMAN_TILE: Tile = [40, 27];

/** Spots next to houses and on the square. What grows there depends on the season. */
const GARDEN_SPOTS: readonly Tile[] = [
  [4, 30],
  [9, 30], // cabin
  [5, 19],
  [10, 19], // library
  [48, 19],
  [53, 19], // bookshelf hall
  [49, 30],
  [54, 30], // post office
  [10, 9],
  [15, 9], // observatory
  [22, 24],
  [37, 24], // village square
];

/** Spots on the beach. */
const BEACH_SPOTS: readonly Tile[] = [
  [8, 35],
  [25, 36],
  [36, 35],
  [44, 36],
];

type GardenKind = 'tulips' | 'sunflowers' | 'pumpkins' | 'sapling';
type BeachKind = 'shells' | 'umbrella' | 'leafPile' | 'snowPile';

const GARDEN_BY_SEASON: Readonly<Record<Season, GardenKind>> = {
  spring: 'tulips',
  summer: 'sunflowers',
  autumn: 'pumpkins',
  winter: 'sapling',
};

const BEACH_BY_SEASON: Readonly<Record<Season, BeachKind>> = {
  spring: 'shells',
  summer: 'umbrella',
  autumn: 'leafPile',
  winter: 'snowPile',
};
const LIGHTHOUSE = { col: 54, row: 35, w: 3, h: 2 };

/** Fence pieces on row 33, with gaps so you can walk down to the beach. */
const FENCE_ROW = 33;
const FENCE_RUNS: readonly Tile[] = [
  [3, 14],
  [17, 27],
  [32, 44],
  [49, 56],
];

/**
 * Builds all map data: tiles, blocked cells, props and collision rectangles.
 */
export function createVillageMap({
  season,
  seed = 7,
}: {
  season: Season;
  seed?: number;
}): VillageMap {
  const tiles = new Uint8Array(MAP_COLS * MAP_ROWS); // GRASS by default
  const blocked = new Uint8Array(MAP_COLS * MAP_ROWS);
  const occupied = new Uint8Array(MAP_COLS * MAP_ROWS); // used only while placing trees
  const index = (c: number, r: number) => r * MAP_COLS + c;
  const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < MAP_COLS && r < MAP_ROWS;

  const fill = (
    grid: Uint8Array,
    value: number,
    c0: number,
    r0: number,
    c1: number,
    r1: number,
  ) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) if (inside(c, r)) grid[index(c, r)] = value;
    }
  };

  // Ground
  fill(tiles, T.SAND, 0, 34, MAP_COLS - 1, 37);
  fill(tiles, T.WATER, 0, 38, MAP_COLS - 1, MAP_ROWS - 1);
  fill(tiles, T.PATH, 10, 10, 48, 11); // top path
  fill(tiles, T.PATH, 4, 20, 56, 21); // main path
  fill(tiles, T.PATH, 4, 31, 56, 32); // lower path
  fill(tiles, T.PATH, 29, 10, 30, 33); // center road down to the beach
  fill(tiles, T.PATH, 11, 22, 12, 30); // west link
  fill(tiles, T.PATH, 47, 22, 48, 30); // east link
  fill(tiles, T.PLAZA, 24, 16, 35, 25); // village square

  // Buildings, their doors and the short path from each door
  const buildings: Building[] = BUILDINGS.map((b) => {
    const centerCol = b.col + b.w / 2;
    fill(blocked, 1, b.col, b.row, b.col + b.w - 1, b.row + b.h - 1);
    fill(occupied, 1, b.col - 1, b.row - 1, b.col + b.w, b.row + b.h + 1);
    // Path from the door down to the nearest road (stops when it reaches one)
    for (let r = b.row + b.h; r < MAP_ROWS && tiles[index(centerCol, r)] === T.GRASS; r++) {
      fill(tiles, T.PATH, centerCol - 1, r, centerCol, r);
    }
    return {
      ...b,
      door: { x: centerCol * TILE, y: (b.row + b.h) * TILE },
    };
  });

  // Village edges: trees on the sides and top, water at the bottom
  fill(blocked, 1, 0, 0, MAP_COLS - 1, 1);
  fill(blocked, 1, 0, 0, 1, 37);
  fill(blocked, 1, MAP_COLS - 2, 0, MAP_COLS - 1, 37);
  fill(blocked, 1, 0, 38, MAP_COLS - 1, MAP_ROWS - 1);

  const fences: VillageMap['fences'] = [];
  for (const [c0, c1] of FENCE_RUNS) {
    for (let c = c0; c <= c1; c++) {
      if (tiles[index(c, FENCE_ROW)] !== T.GRASS) continue; // keep road crossings open
      fences.push({ col: c, row: FENCE_ROW });
      blocked[index(c, FENCE_ROW)] = 1;
      occupied[index(c, FENCE_ROW)] = 1;
    }
  }

  fill(
    blocked,
    1,
    LIGHTHOUSE.col,
    LIGHTHOUSE.row,
    LIGHTHOUSE.col + LIGHTHOUSE.w - 1,
    LIGHTHOUSE.row + LIGHTHOUSE.h - 1,
  );

  /** Collision rectangles in world pixels, for things smaller than a tile. */
  const rects: Rect[] = [];
  /** Tall things drawn in depth order together with the player. */
  const props: MapProp[] = [];
  /** Low things painted once into the ground layer. */
  const lowProps: LowProp[] = [];

  const anchorOf = (c: number, r: number): Point => ({
    x: c * TILE + TILE / 2,
    y: r * TILE + TILE - 2,
  });

  LAMP_TILES.forEach(([c, r], lampIndex) => {
    const { x, y } = anchorOf(c, r);
    props.push({ kind: 'lamp', x, y, lampIndex });
    rects.push({ x: x - 2, y: y - 3, w: 4, h: 3 });
    occupied[index(c, r)] = 1;
  });

  for (const [c, r] of BENCH_TILES) {
    lowProps.push({ kind: 'bench', col: c, row: r });
    rects.push({ x: c * TILE + 1, y: r * TILE + 6, w: 14, h: 7 });
    occupied[index(c, r)] = 1;
  }

  lowProps.push({ kind: 'campfire', col: CAMPFIRE_TILE[0], row: CAMPFIRE_TILE[1] });
  rects.push({ x: CAMPFIRE_TILE[0] * TILE + 2, y: CAMPFIRE_TILE[1] * TILE + 4, w: 12, h: 10 });

  // Seasonal decorations. Gardens are always solid, so paths stay the same all year.
  const garden = GARDEN_BY_SEASON[season];
  for (const [c, r] of GARDEN_SPOTS) {
    const { x, y } = anchorOf(c, r);
    if (garden === 'tulips' || garden === 'pumpkins')
      lowProps.push({ kind: garden, col: c, row: r });
    else props.push({ kind: garden, x, y });
    rects.push({ x: c * TILE + 2, y: r * TILE + 6, w: 12, h: 8 });
    occupied[index(c, r)] = 1;
  }

  const beach = BEACH_BY_SEASON[season];
  for (const [c, r] of BEACH_SPOTS) {
    const { x, y } = anchorOf(c, r);
    if (beach === 'umbrella') {
      props.push({ kind: 'umbrella', x, y });
      rects.push({ x: x - 1, y: y - 3, w: 2, h: 3 }); // only the pole is solid
    } else {
      lowProps.push({ kind: beach, col: c, row: r });
    }
  }

  if (season === 'winter') {
    const { x, y } = anchorOf(...SNOWMAN_TILE);
    props.push({ kind: 'snowman', x, y });
    rects.push({ x: x - 5, y: y - 5, w: 10, h: 5 });
    occupied[index(...SNOWMAN_TILE)] = 1;
  }

  props.push({
    kind: 'lighthouse',
    x: (LIGHTHOUSE.col + LIGHTHOUSE.w / 2) * TILE,
    y: (LIGHTHOUSE.row + LIGHTHOUSE.h) * TILE,
  });

  // Trees: a dense border, then a few scattered ones on free grass
  const rng = createRng(seed);
  const addTree = (c: number, r: number, jitter = true) => {
    const { x, y } = anchorOf(c, r);
    const jx = jitter ? Math.round((rng() - 0.5) * 6) : 0;
    const variant = rng() < 0.55 ? ('pine' as const) : ('round' as const);
    const tint = Math.floor(rng() * 3);
    props.push({ kind: 'tree', variant, tint, x: x + jx, y });
    rects.push({ x: x + jx - 3, y: y - 4, w: 6, h: 4 });
  };

  for (let c = 0; c < MAP_COLS; c += 2) addTree(c, 0);
  for (let c = 1; c < MAP_COLS; c += 2) addTree(c, 1);
  for (let r = 3; r <= 33; r += 2) {
    addTree(0, r);
    addTree(1, r + 1);
    addTree(MAP_COLS - 1, r);
    addTree(MAP_COLS - 2, r + 1);
  }

  const isClearGrass = (c: number, r: number) => {
    for (let y = r - 2; y <= r + 1; y++) {
      for (let x = c - 1; x <= c + 1; x++) {
        if (!inside(x, y)) return false;
        const i = index(x, y);
        if (tiles[i] !== T.GRASS || blocked[i] || occupied[i]) return false;
      }
    }
    return true;
  };

  let placed = 0;
  for (let attempt = 0; attempt < 600 && placed < 34; attempt++) {
    const c = 3 + Math.floor(rng() * (MAP_COLS - 6));
    const r = 4 + Math.floor(rng() * 28);
    if (!isClearGrass(c, r)) continue;
    addTree(c, r);
    fill(occupied, 1, c - 1, r - 2, c + 1, r + 1);
    placed++;
  }

  const cabin = buildings.find((b) => b.id === 'cabin');
  if (!cabin) throw new Error('The map needs a cabin to place the player.');

  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tiles,
    blocked,
    buildings,
    fences,
    props,
    lowProps,
    rects,
    spawn: { x: cabin.door.x, y: cabin.door.y + TILE * 1.5 },
    tileAt: (c: number, r: number) => (inside(c, r) ? (tiles[index(c, r)] ?? T.WATER) : T.WATER),
  };
}

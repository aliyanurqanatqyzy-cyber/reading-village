import { TILE, MAP_COLS, MAP_ROWS } from './constants.js';
import { createRng } from './random.js';
import type { Point, Rect, Season } from './types.js';

/*
 * The world: 96 × 72 tiles split into zones. The village square (level 1) is small and dense;
 * every other zone opens at a higher level. Everything here is plain data, no drawing.
 */

/** Ground tile types. */
export const T = Object.freeze({
  GRASS: 0,
  PATH: 1,
  PLAZA: 2,
  SAND: 3,
  WATER: 4,
  HEDGE: 5,
  /** Water with a bridge over it. The bridge itself is a barrier prop. */
  BRIDGE: 6,
  RAIL: 7,
  SOIL: 8,
} as const);

export type TileType = (typeof T)[keyof typeof T];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Inclusive rectangle in tiles. */
export interface TileRect {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
}

export type ZoneId =
  'village' | 'lakeside' | 'market' | 'park' | 'forest' | 'hill' | 'station' | 'garden';

export interface Zone {
  id: ZoneId;
  name: string;
  /** Player level needed to enter. */
  level: number;
  rects: readonly TileRect[];
}

export type BuildingId =
  | 'cabin'
  | 'library'
  | 'bookshelf'
  | 'clock-tower'
  | 'observatory'
  | 'post-office'
  | 'bookshop'
  | 'cafe'
  | 'station';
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
  zone: ZoneId;
  /** Centre of the doorstep, in world pixels. */
  door: Point;
}

export type BarrierKind = 'gate' | 'bridge' | 'railBarrier' | 'rope';

/** Something that blocks the way into a zone until the player reaches its level. */
export interface Barrier {
  id: string;
  kind: BarrierKind;
  /** The zone this barrier leads into. */
  leadsTo: ZoneId;
  col: number;
  row: number;
  w: number;
  h: number;
}

export interface Signpost {
  barrierId: string;
  leadsTo: ZoneId;
  /** Feet of the sign in world pixels. */
  x: number;
  y: number;
}

export type MapProp =
  | { kind: 'lamp'; x: number; y: number; lampIndex: number }
  | { kind: 'tree'; variant: 'pine' | 'round'; tint: number; x: number; y: number }
  | {
      kind:
        | 'snowman'
        | 'lighthouse'
        | 'sunflowers'
        | 'umbrella'
        | 'sapling'
        | 'noticeBoard'
        | 'perch'
        | 'well'
        | 'stall'
        | 'bush'
        | 'mailbox'
        | 'tent'
        | 'train'
        | 'fountain'
        | 'cafeTable'
        | 'telescopeStand'
        | 'roseArch'
        | 'chest';
      x: number;
      y: number;
    };

export interface LowProp {
  kind:
    | 'bench'
    | 'campfire'
    | 'tulips'
    | 'pumpkins'
    | 'shells'
    | 'leafPile'
    | 'snowPile'
    | 'crates'
    | 'log'
    | 'deck';
  col: number;
  row: number;
}

export interface VillageMap {
  cols: number;
  rows: number;
  tiles: Uint8Array;
  /** Always solid: walls, water, hedges, trees' trunks are in `rects`. */
  blocked: Uint8Array;
  /** Index into ZONES for every tile. */
  zoneOf: Uint8Array;
  buildings: Building[];
  barriers: readonly Barrier[];
  signs: Signpost[];
  props: MapProp[];
  lowProps: LowProp[];
  rects: Rect[];
  /** Things to use that are not buildings or villagers, in world pixels (feet position in front). */
  spots: { fountain: Point; lookout: Point; chest: Point };
  spawn: Point;
  tileAt(col: number, row: number): number;
  zoneAt(col: number, row: number): Zone;
}

type Tile = readonly [col: number, row: number];

const rect = (c0: number, r0: number, c1: number, r1: number): TileRect => ({ c0, r0, c1, r1 });

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

/** Order matters: a tile belongs to the first zone that contains it. Lakeside is the rest. */
export const ZONES: readonly Zone[] = Object.freeze([
  { id: 'village', name: 'Village Square', level: 1, rects: [rect(30, 24, 61, 45)] },
  { id: 'market', name: 'Market Street', level: 3, rects: [rect(76, 16, 95, 40)] },
  { id: 'park', name: 'Park', level: 4, rects: [rect(76, 41, 95, 59)] },
  { id: 'forest', name: 'Forest Camp', level: 5, rects: [rect(0, 0, 58, 9)] },
  { id: 'hill', name: 'Hill Lookout', level: 6, rects: [rect(59, 0, 72, 9)] },
  { id: 'station', name: 'Train Station', level: 7, rects: [rect(0, 10, 15, 50)] },
  { id: 'garden', name: 'Secret Garden', level: 8, rects: [rect(0, 51, 15, 59)] },
  { id: 'lakeside', name: 'Lakeside', level: 2, rects: [rect(0, 0, MAP_COLS - 1, MAP_ROWS - 1)] },
]);

export const BUILDINGS: readonly BuildingDef[] = Object.freeze([
  {
    id: 'cabin',
    name: 'My Cabin',
    col: 33,
    row: 37,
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
    col: 32,
    row: 26,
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
    col: 52,
    row: 26,
    w: 8,
    h: 6,
    style: 'gable',
    roof: '#FF8A3D',
    wall: '#FFEBD3',
    doorColor: '#3D7BF0',
  },
  {
    id: 'observatory',
    name: 'Stats Observatory',
    col: 26,
    row: 12,
    w: 8,
    h: 6,
    style: 'dome',
    roof: '#6C5CE7',
    wall: '#EEF0F8',
    doorColor: '#FFC933',
  },
  {
    id: 'clock-tower',
    name: 'Clock Tower',
    col: 60,
    row: 10,
    w: 4,
    h: 8,
    style: 'tower',
    roof: '#18B892',
    wall: '#EFE8DC',
    doorColor: '#E84A8A',
  },
  {
    id: 'post-office',
    name: 'Post Office',
    col: 56,
    row: 49,
    w: 6,
    h: 5,
    style: 'gable',
    roof: '#F2453D',
    wall: '#FFF4E8',
    doorColor: '#2E6BE6',
  },
  {
    id: 'bookshop',
    name: 'Bookshop',
    col: 80,
    row: 16,
    w: 8,
    h: 6,
    style: 'gable',
    roof: '#18B892',
    wall: '#FFF4E8',
    doorColor: '#F2453D',
  },
  {
    id: 'cafe',
    name: 'Café',
    col: 88,
    row: 17,
    w: 6,
    h: 5,
    style: 'gable',
    roof: '#E84A8A',
    wall: '#FFF1DC',
    doorColor: '#2E6BE6',
  },
  {
    id: 'station',
    name: 'Train Station',
    col: 8,
    row: 18,
    w: 6,
    h: 5,
    style: 'gable',
    roof: '#2A3550',
    wall: '#EFE8DC',
    doorColor: '#FFC933',
  },
]);

/** Barriers and the sign that stands next to each one, on the side the player comes from. */
const BARRIERS: ReadonlyArray<Barrier & { sign: Tile }> = [
  {
    id: 'village-north',
    kind: 'gate',
    leadsTo: 'lakeside',
    col: 45,
    row: 24,
    w: 2,
    h: 1,
    sign: [43, 25],
  },
  {
    id: 'village-south',
    kind: 'gate',
    leadsTo: 'lakeside',
    col: 45,
    row: 45,
    w: 2,
    h: 1,
    sign: [48, 42],
  },
  {
    id: 'village-west',
    kind: 'gate',
    leadsTo: 'lakeside',
    col: 30,
    row: 34,
    w: 1,
    h: 2,
    sign: [31, 32],
  },
  {
    id: 'village-east',
    kind: 'gate',
    leadsTo: 'lakeside',
    col: 61,
    row: 34,
    w: 1,
    h: 2,
    sign: [60, 32],
  },
  {
    id: 'market-bridge',
    kind: 'bridge',
    leadsTo: 'market',
    col: 73,
    row: 34,
    w: 3,
    h: 2,
    sign: [71, 33],
  },
  { id: 'park-gate', kind: 'gate', leadsTo: 'park', col: 84, row: 41, w: 2, h: 1, sign: [82, 39] },
  {
    id: 'forest-gate',
    kind: 'gate',
    leadsTo: 'forest',
    col: 38,
    row: 10,
    w: 2,
    h: 1,
    sign: [41, 12],
  },
  { id: 'hill-rope', kind: 'rope', leadsTo: 'hill', col: 66, row: 10, w: 2, h: 1, sign: [65, 12] },
  {
    id: 'station-barrier',
    kind: 'railBarrier',
    leadsTo: 'station',
    col: 16,
    row: 34,
    w: 1,
    h: 2,
    sign: [18, 32],
  },
  {
    id: 'garden-gate',
    kind: 'gate',
    leadsTo: 'garden',
    col: 7,
    row: 51,
    w: 2,
    h: 1,
    sign: [9, 49],
  },
];

/** 24 lamp posts. The first 8 are in the village square, so they light up first. */
const LAMP_TILES: readonly Tile[] = [
  [40, 30],
  [51, 30],
  [40, 39],
  [51, 39],
  [33, 33],
  [58, 33],
  [33, 42],
  [58, 42],
  [26, 22],
  [34, 22],
  [52, 22],
  [58, 22],
  [42, 19],
  [50, 19],
  [26, 49],
  [36, 49],
  [53, 49],
  [64, 49],
  [24, 28],
  [24, 40],
  [67, 28],
  [67, 40],
  [40, 55],
  [52, 55],
];

const BENCH_TILES: readonly Tile[] = [
  [41, 33],
  [50, 33],
  [41, 36],
  [50, 36],
  [33, 56],
  [48, 56],
  [28, 23],
];

/** Spots next to houses and paths. What grows there depends on the season. */
const GARDEN_SPOTS: readonly Tile[] = [
  [34, 42],
  [37, 42],
  [37, 33],
  [54, 33],
  [57, 33],
  [43, 28],
  [48, 28], // village
  [27, 18],
  [32, 18],
  [59, 18],
  [64, 18],
  [56, 54],
  [61, 54], // lakeside buildings
  [80, 52],
  [91, 52],
  [82, 22],
  [93, 22], // park and market
  [10, 55],
  [4, 55],
  [9, 58], // secret garden
];

const BEACH_SPOTS: readonly Tile[] = [
  [24, 56],
  [38, 57],
  [50, 57],
  [60, 56],
];

const VILLAGE_PROPS: ReadonlyArray<{ kind: Extract<MapProp['kind'], string>; tile: Tile }> = [
  { kind: 'noticeBoard', tile: [43, 30] },
  { kind: 'perch', tile: [48, 30] },
  { kind: 'well', tile: [47, 38] },
  { kind: 'mailbox', tile: [38, 42] },
  { kind: 'bush', tile: [31, 26] },
  { kind: 'bush', tile: [31, 30] },
  { kind: 'bush', tile: [60, 26] },
  { kind: 'bush', tile: [60, 29] },
  { kind: 'bush', tile: [60, 40] },
  { kind: 'bush', tile: [31, 37] },
  { kind: 'bush', tile: [44, 41] },
];

const VILLAGE_TREES: readonly Tile[] = [
  [41, 26],
  [50, 26],
  [31, 41],
];

const CAMPFIRE_TILE: Tile = [30, 57];

/** Props in the zones that open at level 3 and higher. `solid` is the blocked box size in px. */
const ZONE_PROPS: ReadonlyArray<{
  kind: Extract<MapProp['kind'], string>;
  tile: Tile;
  solid: readonly [w: number, h: number];
}> = [
  // Market Street: café tables on the square
  { kind: 'cafeTable', tile: [86, 25], solid: [12, 5] },
  { kind: 'cafeTable', tile: [89, 25], solid: [12, 5] },
  { kind: 'cafeTable', tile: [86, 29], solid: [12, 5] },
  { kind: 'cafeTable', tile: [89, 29], solid: [12, 5] },
  // Park: the wishing fountain stands in the pond
  { kind: 'fountain', tile: [86, 51], solid: [0, 0] },
  // Forest Camp
  { kind: 'tent', tile: [31, 3], solid: [28, 8] },
  { kind: 'tent', tile: [46, 3], solid: [28, 8] },
  // Hill Lookout
  { kind: 'telescopeStand', tile: [66, 2], solid: [8, 4] },
  // Train Station: a small train waiting on the rails
  { kind: 'train', tile: [6, 33], solid: [30, 124] },
  // Secret Garden
  { kind: 'roseArch', tile: [8, 52], solid: [0, 0] },
  { kind: 'chest', tile: [3, 58], solid: [14, 6] },
];

const ZONE_LOW_PROPS: readonly LowProp[] = [
  { kind: 'campfire', col: 35, row: 5 },
  { kind: 'log', col: 33, row: 5 },
  { kind: 'log', col: 37, row: 5 },
  { kind: 'deck', col: 64, row: 2 },
  { kind: 'bench', col: 68, row: 4 },
  { kind: 'bench', col: 81, row: 47 },
  { kind: 'bench', col: 90, row: 47 },
  { kind: 'bench', col: 12, row: 27 },
  { kind: 'bench', col: 12, row: 31 },
];
const SNOWMAN_TILE: Tile = [36, 51];
const STALL: TileRect = rect(52, 38, 55, 39);
const LIGHTHOUSE: TileRect = rect(66, 56, 68, 57);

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

// ---------------------------------------------------------------------------
// Builder
// ---------------------------------------------------------------------------

/** Builds all map data: tiles, zones, blocked cells, props and collision rectangles. */
export function createVillageMap({
  season,
  seed = 7,
}: {
  season: Season;
  seed?: number;
}): VillageMap {
  const size = MAP_COLS * MAP_ROWS;
  const tiles = new Uint8Array(size); // GRASS by default
  const blocked = new Uint8Array(size);
  const occupied = new Uint8Array(size); // only used while placing trees
  const zoneOf = new Uint8Array(size);
  const index = (c: number, r: number) => r * MAP_COLS + c;
  const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < MAP_COLS && r < MAP_ROWS;
  const tileAt = (c: number, r: number) =>
    inside(c, r) ? (tiles[index(c, r)] ?? T.WATER) : T.WATER;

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
  const fillRect = (grid: Uint8Array, value: number, area: TileRect) =>
    fill(grid, value, area.c0, area.r0, area.c1, area.r1);

  // Zones: walk the list backwards so earlier zones win
  for (let z = ZONES.length - 1; z >= 0; z--) {
    for (const area of ZONES[z]?.rects ?? []) fillRect(zoneOf, z, area);
  }

  // ---- Water, beach and the river
  fill(tiles, T.WATER, 0, 60, MAP_COLS - 1, MAP_ROWS - 1); // the lake
  fill(tiles, T.SAND, 18, 55, 72, 59);
  fill(tiles, T.WATER, 16, 51, 17, 59); // a channel hides the secret garden
  fill(tiles, T.WATER, 73, 0, 75, 59); // the river
  fill(tiles, T.BRIDGE, 73, 34, 75, 35);

  // ---- Lakeside roads
  fill(tiles, T.PATH, 20, 20, 72, 21); // north road
  fill(tiles, T.PATH, 20, 47, 72, 48); // south road
  fill(tiles, T.PATH, 22, 20, 23, 48); // west road
  fill(tiles, T.PATH, 68, 20, 69, 48); // east road
  fill(tiles, T.PATH, 45, 22, 46, 23); // to the village north gate
  fill(tiles, T.PATH, 45, 46, 46, 54); // village south gate to the beach
  fill(tiles, T.PATH, 16, 34, 29, 35); // west: village gate to the station
  fill(tiles, T.PATH, 62, 34, 72, 35); // east: village gate to the bridge
  fill(tiles, T.PATH, 38, 10, 39, 19); // up to the forest
  fill(tiles, T.PATH, 66, 10, 67, 19); // up to the hill

  // ---- Village square (level 1)
  fill(tiles, T.HEDGE, 30, 24, 61, 24);
  fill(tiles, T.HEDGE, 30, 45, 61, 45);
  fill(tiles, T.HEDGE, 30, 24, 30, 45);
  fill(tiles, T.HEDGE, 61, 24, 61, 45);
  fill(tiles, T.PATH, 31, 34, 60, 35); // east-west street
  fill(tiles, T.PATH, 45, 25, 46, 44); // north-south street
  fill(tiles, T.PATH, 31, 43, 60, 44); // lower lane
  fill(tiles, T.PLAZA, 40, 30, 51, 39);
  fill(tiles, T.WATER, 40, 40, 43, 42); // duck pond
  fill(tiles, T.SOIL, 56, 37, 59, 41); // vegetable garden

  // ---- Locked zones get their ground now; their buildings come in a later step
  fill(tiles, T.PATH, 76, 34, 92, 35); // market street
  fill(tiles, T.PLAZA, 80, 22, 91, 32);
  fill(tiles, T.PATH, 84, 36, 85, 43);
  fill(tiles, T.PATH, 78, 44, 93, 45); // park loop
  fill(tiles, T.PATH, 78, 55, 93, 56);
  fill(tiles, T.PATH, 78, 44, 79, 56);
  fill(tiles, T.PATH, 92, 44, 93, 56);
  fill(tiles, T.WATER, 84, 48, 87, 51); // park pond
  fill(tiles, T.PATH, 38, 1, 39, 9); // forest trail
  fill(tiles, T.PATH, 66, 1, 67, 9); // hill steps
  fill(tiles, T.RAIL, 5, 10, 6, 50); // railway
  fill(tiles, T.PLAZA, 8, 24, 12, 35); // platform
  fill(tiles, T.PATH, 13, 34, 15, 35);
  fill(tiles, T.PATH, 7, 36, 8, 50); // to the secret garden
  fill(tiles, T.HEDGE, 2, 53, 13, 53); // garden maze walls
  fill(tiles, T.HEDGE, 2, 56, 11, 56);
  fill(tiles, T.PATH, 7, 52, 8, 52);

  // Solid ground types
  for (let i = 0; i < size; i++) {
    const type = tiles[i];
    if (type === T.WATER || type === T.HEDGE || type === T.SOIL) blocked[i] = 1;
  }
  // Gate openings in the hedge are paths, controlled by barriers
  for (const b of BARRIERS)
    fill(
      tiles,
      b.kind === 'bridge' ? T.BRIDGE : T.PATH,
      b.col,
      b.row,
      b.col + b.w - 1,
      b.row + b.h - 1,
    );
  for (const b of BARRIERS) fill(blocked, 0, b.col, b.row, b.col + b.w - 1, b.row + b.h - 1);
  for (let i = 0; i < size; i++) if (tiles[i] !== T.GRASS) occupied[i] = 1;

  // ---- Buildings, doors and the short path from each door
  const buildings: Building[] = BUILDINGS.map((b) => {
    const centerCol = b.col + b.w / 2;
    fill(blocked, 1, b.col, b.row, b.col + b.w - 1, b.row + b.h - 1);
    fill(occupied, 1, b.col - 1, b.row - 1, b.col + b.w, b.row + b.h + 1);
    for (let r = b.row + b.h; r < MAP_ROWS && tileAt(centerCol, r) === T.GRASS; r++) {
      fill(tiles, T.PATH, centerCol - 1, r, centerCol, r);
      fill(occupied, 1, centerCol - 1, r, centerCol, r);
    }
    const zone = ZONES[zoneOf[index(b.col, b.row)] ?? 0]?.id ?? 'village';
    return { ...b, zone, door: { x: centerCol * TILE, y: (b.row + b.h) * TILE } };
  });

  // ---- World edges: trees all around
  fill(blocked, 1, 0, 0, MAP_COLS - 1, 0);
  fill(blocked, 1, 0, 0, 0, MAP_ROWS - 1);
  fill(blocked, 1, MAP_COLS - 1, 0, MAP_COLS - 1, MAP_ROWS - 1);

  const rects: Rect[] = [];
  const props: MapProp[] = [];
  const lowProps: LowProp[] = [];
  const anchorOf = (c: number, r: number): Point => ({
    x: c * TILE + TILE / 2,
    y: r * TILE + TILE - 2,
  });
  const claim = (c: number, r: number) => {
    if (inside(c, r)) occupied[index(c, r)] = 1;
  };

  LAMP_TILES.forEach(([c, r], lampIndex) => {
    const { x, y } = anchorOf(c, r);
    props.push({ kind: 'lamp', x, y, lampIndex });
    rects.push({ x: x - 2, y: y - 3, w: 4, h: 3 });
    claim(c, r);
  });

  for (const [c, r] of BENCH_TILES) {
    lowProps.push({ kind: 'bench', col: c, row: r });
    rects.push({ x: c * TILE + 1, y: r * TILE + 6, w: 14, h: 7 });
    claim(c, r);
  }

  lowProps.push({ kind: 'campfire', col: CAMPFIRE_TILE[0], row: CAMPFIRE_TILE[1] });
  rects.push({ x: CAMPFIRE_TILE[0] * TILE + 2, y: CAMPFIRE_TILE[1] * TILE + 4, w: 12, h: 10 });

  for (const { kind, tile } of VILLAGE_PROPS) {
    const { x, y } = anchorOf(...tile);
    props.push({ kind, x, y } as MapProp);
    const half = kind === 'noticeBoard' || kind === 'well' ? 7 : kind === 'bush' ? 6 : 3;
    rects.push({ x: x - half, y: y - 5, w: half * 2, h: 5 });
    claim(...tile);
  }

  for (const { kind, tile, solid } of ZONE_PROPS) {
    const { x, y } = anchorOf(...tile);
    props.push({ kind, x, y } as MapProp);
    if (solid[0] > 0)
      rects.push({ x: x - solid[0] / 2, y: y - solid[1], w: solid[0], h: solid[1] });
    claim(...tile);
  }
  for (const low of ZONE_LOW_PROPS) {
    lowProps.push(low);
    claim(low.col, low.row);
    if (low.kind === 'bench')
      rects.push({ x: low.col * TILE + 1, y: low.row * TILE + 6, w: 14, h: 7 });
    if (low.kind === 'campfire')
      rects.push({ x: low.col * TILE + 2, y: low.row * TILE + 4, w: 12, h: 10 });
    if (low.kind === 'log')
      rects.push({ x: low.col * TILE + 1, y: low.row * TILE + 8, w: 14, h: 5 });
  }
  fill(occupied, 1, 64, 1, 70, 5); // keep the lookout clear of trees
  fill(occupied, 1, 0, 51, 15, 59); // the secret garden is planted by hand

  // Market stall and crates next to it
  fillRect(blocked, 1, STALL);
  fillRect(occupied, 1, STALL);
  props.push({
    kind: 'stall',
    x: ((STALL.c0 + STALL.c1 + 1) / 2) * TILE,
    y: (STALL.r1 + 1) * TILE,
  });
  lowProps.push({ kind: 'crates', col: 53, row: 41 });
  rects.push({ x: 53 * TILE + 1, y: 41 * TILE + 5, w: 14, h: 9 });

  fillRect(blocked, 1, LIGHTHOUSE);
  props.push({
    kind: 'lighthouse',
    x: ((LIGHTHOUSE.c0 + LIGHTHOUSE.c1 + 1) / 2) * TILE,
    y: (LIGHTHOUSE.r1 + 1) * TILE,
  });

  // ---- Seasonal decorations. Gardens are always solid, so paths stay the same all year.
  const garden = GARDEN_BY_SEASON[season];
  for (const [c, r] of GARDEN_SPOTS) {
    const { x, y } = anchorOf(c, r);
    if (garden === 'tulips' || garden === 'pumpkins')
      lowProps.push({ kind: garden, col: c, row: r });
    else props.push({ kind: garden, x, y });
    rects.push({ x: c * TILE + 2, y: r * TILE + 6, w: 12, h: 8 });
    claim(c, r);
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
    claim(...SNOWMAN_TILE);
  }

  // ---- Signposts in front of every barrier
  const signs: Signpost[] = BARRIERS.map((b) => {
    const { x, y } = anchorOf(...b.sign);
    rects.push({ x: x - 2, y: y - 3, w: 4, h: 3 });
    claim(...b.sign);
    return { barrierId: b.id, leadsTo: b.leadsTo, x, y };
  });
  for (const b of BARRIERS) fill(occupied, 1, b.col - 1, b.row - 1, b.col + b.w, b.row + b.h);

  // ---- Trees
  const rng = createRng(seed);
  const addTree = (c: number, r: number, jitter = 6) => {
    const { x, y } = anchorOf(c, r);
    const jx = Math.round((rng() - 0.5) * jitter);
    const variant = rng() < 0.5 ? ('pine' as const) : ('round' as const);
    props.push({ kind: 'tree', variant, tint: Math.floor(rng() * 3), x: x + jx, y });
    rects.push({ x: x + jx - 3, y: y - 4, w: 6, h: 4 });
    fill(occupied, 1, c - 1, r - 1, c + 1, r);
  };

  for (const [c, r] of VILLAGE_TREES) addTree(c, r, 0);

  // A thick border of trees around the world (not over the lake)
  for (let c = 0; c < MAP_COLS; c += 2) addTree(c, 0);
  for (let r = 2; r < 60; r += 2) {
    addTree(0, r);
    addTree(MAP_COLS - 1, r + 1);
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

  // The forest is dense; elsewhere trees are scattered. The camp clearing stays open.
  const forest = ZONES.findIndex((z) => z.id === 'forest');
  for (let r = 2; r <= 9; r += 2) {
    for (let c = 2; c < 58; c += 2) {
      const inClearing = c >= 28 && c <= 47 && r >= 2 && r <= 7;
      if (!inClearing && zoneOf[index(c, r)] === forest && isClearGrass(c, r) && rng() < 0.85)
        addTree(c, r);
    }
  }
  let placed = 0;
  for (let attempt = 0; attempt < 4000 && placed < 120; attempt++) {
    const c = 2 + Math.floor(rng() * (MAP_COLS - 4));
    const r = 3 + Math.floor(rng() * 54);
    if (zoneOf[index(c, r)] === 0) continue; // the village has its own hand-placed trees
    if (!isClearGrass(c, r)) continue;
    addTree(c, r);
    placed++;
  }

  const cabin = buildings.find((b) => b.id === 'cabin');
  if (!cabin) throw new Error('The map needs a cabin to place the player.');

  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tiles,
    blocked,
    zoneOf,
    buildings,
    barriers: BARRIERS.map(({ sign: _sign, ...barrier }) => barrier),
    signs,
    props,
    lowProps,
    rects,
    spots: {
      fountain: { x: 86 * TILE, y: 52 * TILE + 8 },
      lookout: { x: 66 * TILE + 8, y: 3 * TILE + 10 },
      chest: { x: 3 * TILE + 8, y: 59 * TILE + 4 },
    },
    spawn: { x: cabin.door.x, y: cabin.door.y + TILE * 1.5 },
    tileAt,
    zoneAt: (c, r) => ZONES[inside(c, r) ? (zoneOf[index(c, r)] ?? 0) : 0] ?? (ZONES[0] as Zone),
  };
}

// ---------------------------------------------------------------------------
// Levels
// ---------------------------------------------------------------------------

export function zoneById(id: ZoneId): Zone {
  const zone = ZONES.find((z) => z.id === id);
  if (!zone) throw new Error(`Unknown zone ${id}`);
  return zone;
}

export const isBarrierOpen = (barrier: Barrier, level: number): boolean =>
  level >= zoneById(barrier.leadsTo).level;

/**
 * Tiles the player may not enter at this level: every tile of a locked zone,
 * plus the tiles under closed barriers.
 */
export function computeLockMask(map: VillageMap, level: number): Uint8Array {
  const mask = new Uint8Array(map.cols * map.rows);
  const lockedZones = ZONES.map((z) => z.level > level);
  for (let i = 0; i < mask.length; i++) if (lockedZones[map.zoneOf[i] ?? 0]) mask[i] = 1;
  for (const b of map.barriers) {
    if (isBarrierOpen(b, level)) continue;
    for (let r = b.row; r < b.row + b.h; r++) {
      for (let c = b.col; c < b.col + b.w; c++) mask[r * map.cols + c] = 1;
    }
  }
  return mask;
}

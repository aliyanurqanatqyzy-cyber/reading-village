import { TILE } from './constants.js';
import type { BuildingId } from './map.js';
import type { Point, Rect } from './types.js';

/*
 * Rooms inside the buildings. Each room is 14 × 10 tiles:
 * rows 0-2 are the back wall, columns 0 and 13 are side walls,
 * and the "Bye!" mat at the bottom leads back outside.
 */

export const ROOM_COLS = 14;
export const ROOM_ROWS = 10;
export const WALL_ROWS = 3;

/** Panels that furniture can open. */
export type PanelId =
  | 'cabin-desk'
  | 'wardrobe'
  | 'library'
  | 'bookshelf'
  | 'clock-tower'
  | 'observatory'
  | 'post-office'
  | 'shop'
  | 'bookshop'
  | 'cafe'
  | 'station'
  | 'lookout';

export type FurnitureKind =
  | 'desk'
  | 'sofa'
  | 'bookcase'
  | 'rug'
  | 'wardrobe'
  | 'fireplace'
  | 'plant'
  | 'armchair'
  | 'counter'
  | 'readingTable'
  | 'globe'
  | 'tallShelf'
  | 'gears'
  | 'telescope'
  | 'cubbies'
  | 'mailbags'
  | 'lamp'
  | 'rainbowRug'
  | 'bigPlant'
  | 'foxBed';

/** Things hung on the back wall; they are painted into the room's background. */
export type WallDecor =
  'window' | 'clockFace' | 'starChart' | 'painting' | 'noticeBoard' | 'fairyLights';

export type FloorStyle = 'wood' | 'stone' | 'stars' | 'checker';

export interface Furniture {
  kind: FurnitureKind;
  col: number;
  row: number;
  w: number;
  h: number;
  /** Rugs are walkable; everything else is solid. */
  solid: boolean; /** What happens when the player presses E next to it. */
  use?: { panel: PanelId; verb: string };
  /** Only shown once this shop item is bought. */
  requires?: string;
  /** Hidden once this shop item is bought (it replaces this piece). */
  replacedBy?: string;
}

export interface Room {
  id: BuildingId;
  floor: FloorStyle;
  wall: string;
  decor: ReadonlyArray<{ kind: WallDecor; col: number; w: number; requires?: string }>;
  furniture: readonly Furniture[];
}

const f = (
  kind: FurnitureKind,
  col: number,
  row: number,
  w = 1,
  h = 1,
  use?: Furniture['use'],
): Furniture => ({
  kind,
  col,
  row,
  w,
  h,
  solid: kind !== 'rug' && kind !== 'rainbowRug',
  ...(use ? { use } : {}),
});

/** Furniture that only appears (or disappears) with a bought decoration. */
const decor = (item: Furniture, rule: Pick<Furniture, 'requires' | 'replacedBy'>): Furniture => ({
  ...item,
  ...rule,
});

export const ROOMS: Readonly<Record<BuildingId, Room>> = {
  cabin: {
    id: 'cabin',
    floor: 'wood',
    wall: '#F7C6D9',
    decor: [
      { kind: 'window', col: 5, w: 3 },
      { kind: 'painting', col: 2, w: 2 },
      { kind: 'fairyLights', col: 1, w: 12, requires: 'decor-fairy-lights' },
    ],
    furniture: [
      decor(f('rug', 5, 5, 4, 3), { replacedBy: 'decor-rainbow-rug' }),
      decor(f('rainbowRug', 5, 5, 4, 3), { requires: 'decor-rainbow-rug' }),
      decor(f('bigPlant', 12, 5), { requires: 'decor-monstera' }),
      decor(f('globe', 1, 5), { requires: 'decor-globe' }),
      decor(f('foxBed', 9, 8), { requires: 'decor-fox-bed' }),
      f('bookcase', 1, 2, 3, 2),
      f('desk', 5, 3, 3, 1, { panel: 'cabin-desk', verb: 'read at your desk' }),
      f('fireplace', 9, 2, 2, 2),
      f('wardrobe', 11, 2, 2, 2, { panel: 'wardrobe', verb: 'open the wardrobe' }),
      f('sofa', 2, 6, 3, 1),
      f('armchair', 10, 6),
      f('plant', 1, 8),
      f('plant', 12, 8),
    ],
  },
  library: {
    id: 'library',
    floor: 'wood',
    wall: '#C9DAFB',
    decor: [
      { kind: 'window', col: 5, w: 2 },
      { kind: 'window', col: 8, w: 2 },
    ],
    furniture: [
      f('tallShelf', 1, 2, 3, 2),
      f('tallShelf', 10, 2, 3, 2),
      f('counter', 5, 4, 4, 1, { panel: 'library', verb: 'browse your reading list' }),
      f('lamp', 4, 4),
      f('bookcase', 1, 6, 3, 1),
      f('bookcase', 10, 6, 3, 1),
      f('readingTable', 2, 8, 2, 1),
      f('globe', 11, 8),
      f('rug', 5, 6, 4, 2),
    ],
  },
  bookshelf: {
    id: 'bookshelf',
    floor: 'wood',
    wall: '#FFD9B8',
    decor: [{ kind: 'painting', col: 6, w: 2 }],
    furniture: [
      f('tallShelf', 1, 2, 12, 2, { panel: 'bookshelf', verb: 'look at your finished books' }),
      f('rug', 4, 5, 6, 3),
      f('armchair', 3, 6),
      f('armchair', 10, 6),
      f('lamp', 2, 6),
      f('plant', 1, 8),
      f('plant', 12, 8),
    ],
  },
  'clock-tower': {
    id: 'clock-tower',
    floor: 'stone',
    wall: '#BDEBDD',
    decor: [{ kind: 'clockFace', col: 5, w: 4 }],
    furniture: [
      f('gears', 1, 2, 3, 2),
      f('gears', 10, 2, 3, 2),
      f('rug', 5, 5, 4, 3),
      f('armchair', 6, 5, 2, 1, { panel: 'clock-tower', verb: 'sit down with the reading timer' }),
      f('lamp', 5, 5),
      f('plant', 12, 8),
    ],
  },
  observatory: {
    id: 'observatory',
    floor: 'stars',
    wall: '#3B3486',
    decor: [
      { kind: 'starChart', col: 2, w: 3 },
      { kind: 'window', col: 9, w: 3 },
    ],
    furniture: [
      f('telescope', 6, 3, 2, 2, { panel: 'observatory', verb: 'look through the telescope' }),
      f('globe', 11, 5),
      f('desk', 1, 6, 2, 1),
      f('rug', 4, 6, 6, 2),
      f('plant', 12, 8),
    ],
  },
  bookshop: {
    id: 'bookshop',
    floor: 'wood',
    wall: '#C6F0E4',
    decor: [{ kind: 'window', col: 6, w: 2 }],
    furniture: [
      f('tallShelf', 1, 2, 4, 2),
      f('tallShelf', 9, 2, 4, 2),
      f('counter', 5, 4, 4, 1, { panel: 'bookshop', verb: "browse Mabel's classics" }),
      f('bookcase', 1, 6, 3, 1),
      f('bookcase', 10, 6, 3, 1),
      f('readingTable', 2, 8, 2, 1),
      f('armchair', 11, 8),
      f('rug', 5, 6, 4, 2),
    ],
  },
  cafe: {
    id: 'cafe',
    floor: 'checker',
    wall: '#FFE1EE',
    decor: [
      { kind: 'window', col: 2, w: 2 },
      { kind: 'noticeBoard', col: 6, w: 2 },
      { kind: 'window', col: 10, w: 2 },
    ],
    furniture: [
      f('counter', 4, 3, 6, 1, { panel: 'cafe', verb: 'read the café menu' }),
      f('readingTable', 2, 6, 2, 1),
      f('readingTable', 10, 6, 2, 1),
      f('armchair', 1, 6),
      f('armchair', 12, 6),
      f('plant', 1, 8),
      f('plant', 12, 8),
      f('lamp', 9, 8),
    ],
  },
  station: {
    id: 'station',
    floor: 'stone',
    wall: '#D9E1F2',
    decor: [
      { kind: 'clockFace', col: 5, w: 4 },
      { kind: 'window', col: 1, w: 3 },
      { kind: 'window', col: 10, w: 3 },
    ],
    furniture: [
      f('counter', 9, 4, 4, 1, { panel: 'station', verb: 'look at the book worlds' }),
      f('sofa', 1, 5, 3, 1),
      f('sofa', 1, 7, 3, 1),
      f('mailbags', 12, 7),
      f('globe', 5, 4),
      f('plant', 12, 8),
    ],
  },
  'post-office': {
    id: 'post-office',
    floor: 'checker',
    wall: '#FFD0CC',
    decor: [
      { kind: 'noticeBoard', col: 6, w: 2 },
      { kind: 'window', col: 9, w: 2 },
    ],
    furniture: [
      f('cubbies', 1, 2, 3, 2),
      f('cubbies', 10, 2, 3, 2),
      f('counter', 4, 4, 6, 1, { panel: 'post-office', verb: 'write a letter' }),
      f('mailbags', 2, 7),
      f('mailbags', 11, 7),
      f('plant', 12, 8),
    ],
  },
};

/** Where the player appears inside, just above the "Bye!" mat. */
export const ROOM_SPAWN: Readonly<Point> = Object.freeze({
  x: (ROOM_COLS / 2) * TILE,
  y: (ROOM_ROWS - 1) * TILE - 2,
});

/** Stepping on this area leads back outside. */
export const EXIT_MAT: Readonly<Rect> = Object.freeze({
  x: (ROOM_COLS / 2 - 1) * TILE,
  y: (ROOM_ROWS - 1) * TILE + 6,
  w: TILE * 2,
  h: TILE - 6,
});

/** Whether a piece shows up, given the decorations the player owns. */
export function isShown(
  item: { requires?: string; replacedBy?: string },
  owned: ReadonlySet<string>,
): boolean {
  if (item.requires && !owned.has(item.requires)) return false;
  return !(item.replacedBy && owned.has(item.replacedBy));
}

/** Solid tiles of a room: walls and the furniture that is shown. */
export function roomBlocked(room: Room, owned: ReadonlySet<string> = new Set()): Uint8Array {
  const blocked = new Uint8Array(ROOM_COLS * ROOM_ROWS);
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      if (r < WALL_ROWS || c === 0 || c === ROOM_COLS - 1) blocked[r * ROOM_COLS + c] = 1;
    }
  }
  for (const item of room.furniture) {
    if (!item.solid || !isShown(item, owned)) continue;
    for (let r = item.row; r < item.row + item.h; r++) {
      for (let c = item.col; c < item.col + item.w; c++) blocked[r * ROOM_COLS + c] = 1;
    }
  }
  return blocked;
}

/** The spot in front of a piece of furniture where the player can use it. */
export function useSpot(item: Furniture): Point {
  return { x: (item.col + item.w / 2) * TILE, y: (item.row + item.h) * TILE + 6 };
}

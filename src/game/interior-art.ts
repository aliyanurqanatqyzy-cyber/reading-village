/**
 * Room art: one background (floor, walls, wall decor, rugs, the "Bye!" mat)
 * plus a sprite for each piece of furniture, sorted by depth with the player.
 */
import { TILE } from './constants.js';
import {
  EXIT_MAT,
  ROOM_COLS,
  ROOM_ROWS,
  WALL_ROWS,
  isShown,
  type Furniture,
  type Room,
  type WallDecor,
} from './interiors.js';
import type { WorldPalette } from './palette.js';
import { hashCell } from './random.js';
import { disc, makeCanvas, oval, pick, rect, shade, sprite } from './sprites.js';
import type { PlacedSprite, Sprite } from './types.js';

export interface RoomArt {
  ground: HTMLCanvasElement;
  props: PlacedSprite[];
}

const BOOK_COLORS = [
  '#E84A8A',
  '#3D7BF0',
  '#FF8A3D',
  '#18B892',
  '#6C5CE7',
  '#F2453D',
  '#FFC933',
  '#2A3550',
];
const WOOD = '#C98A55';
const WOOD_DARK = '#8E5A34';
const WOOD_LIGHT = '#E0AA72';

export function buildRoomArt(
  room: Room,
  p: WorldPalette,
  owned: ReadonlySet<string> = new Set(),
): RoomArt {
  const { canvas, ctx } = makeCanvas(ROOM_COLS * TILE, ROOM_ROWS * TILE);
  drawFloor(ctx, room);
  drawWalls(ctx, room);
  for (const d of room.decor) if (isShown(d, owned)) drawDecor(ctx, p, d.kind, d.col, d.w);
  const shown = room.furniture.filter((item) => isShown(item, owned));
  for (const item of shown) {
    if (item.kind === 'rug') drawRug(ctx, item, room);
    if (item.kind === 'rainbowRug') drawRainbowRug(ctx, item);
  }
  drawExitMat(ctx);
  const props = shown
    .filter((item) => item.kind !== 'rug' && item.kind !== 'rainbowRug')
    .map((item) => {
      const s = buildFurniture(item, p);
      return {
        sprite: s,
        left: item.col * TILE,
        top: (item.row + item.h) * TILE - s.height,
        sortY: (item.row + item.h) * TILE - 1,
      };
    });
  return { ground: canvas, props };
}

// ---------------------------------------------------------------------------
// Floor, walls and wall decor
// ---------------------------------------------------------------------------

function drawFloor(ctx: CanvasRenderingContext2D, room: Room): void {
  const top = WALL_ROWS * TILE;
  const w = ROOM_COLS * TILE;
  const h = (ROOM_ROWS - WALL_ROWS) * TILE;
  switch (room.floor) {
    case 'wood':
      for (let y = top; y < top + h; y += 4) {
        const row = (y - top) / 4;
        rect(ctx, row % 2 ? WOOD : shade(WOOD, 0.06), 0, y, w, 4);
        rect(ctx, WOOD_DARK, 0, y + 3, w, 1);
        for (let x = (row * 23) % 40; x < w; x += 40) rect(ctx, WOOD_DARK, x, y, 1, 3); // plank ends
      }
      break;
    case 'stone':
      for (let r = WALL_ROWS; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          const x = c * TILE;
          const y = r * TILE;
          rect(ctx, '#8E97AA', x, y, TILE, TILE);
          rect(
            ctx,
            hashCell(c, r, 1) < 0.5 ? '#B4BCCB' : '#A7B0C1',
            x + 1,
            y + 1,
            TILE - 2,
            TILE - 2,
          );
          rect(ctx, '#C8CFDB', x + 1, y + 1, TILE - 2, 1);
        }
      }
      break;
    case 'stars':
      rect(ctx, '#232060', 0, top, w, h);
      for (let i = 0; i < 70; i++) {
        const x = Math.floor(hashCell(i, 1, 3) * w);
        const y = top + Math.floor(hashCell(i, 2, 3) * h);
        rect(ctx, pick(['#FFFFFF', '#FFD23F', '#A5E8FF'], i), x, y, 1, 1);
      }
      break;
    case 'checker':
      for (let r = WALL_ROWS; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          rect(ctx, (r + c) % 2 ? '#FFF4E8' : '#F2453D', c * TILE, r * TILE, TILE, TILE);
        }
      }
      break;
  }
  rect(ctx, 'rgba(29, 43, 79, 0.25)', 0, top, w, 3); // soft shadow under the wall
}

function drawWalls(ctx: CanvasRenderingContext2D, room: Room): void {
  const w = ROOM_COLS * TILE;
  const wallH = WALL_ROWS * TILE;
  const dark = shade(room.wall, -0.15);
  rect(ctx, room.wall, 0, 0, w, wallH);
  for (let x = 4; x < w; x += 8) rect(ctx, shade(room.wall, 0.12), x, 0, 3, wallH - 10); // wallpaper stripes
  rect(ctx, WOOD_DARK, 0, wallH - 10, w, 10); // wainscot
  rect(ctx, WOOD, 0, wallH - 10, w, 2);
  for (let x = 6; x < w; x += 12) rect(ctx, shade(WOOD_DARK, -0.15), x, wallH - 7, 1, 6);
  rect(ctx, dark, 0, 0, w, 2); // ceiling edge
  // side walls
  const side = (x: number) => {
    rect(ctx, dark, x, 0, TILE, ROOM_ROWS * TILE);
    rect(ctx, shade(dark, -0.15), x === 0 ? TILE - 2 : x, wallH, 2, ROOM_ROWS * TILE - wallH);
  };
  side(0);
  side(w - TILE);
}

function drawDecor(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  kind: WallDecor,
  col: number,
  w: number,
): void {
  const x = col * TILE;
  const width = w * TILE;
  switch (kind) {
    case 'window': {
      // A view of the season outside
      rect(ctx, WOOD_DARK, x + 2, 6, width - 4, 26);
      rect(ctx, p.season === 'winter' ? '#BFD9F7' : '#8FD8FF', x + 4, 8, width - 8, 22);
      rect(ctx, p.grass, x + 4, 22, width - 8, 8);
      rect(
        ctx,
        pick(
          p.roundTrees.map((t) => t.leaf),
          col,
        ),
        x + 7,
        15,
        7,
        8,
      );
      if (p.season === 'winter') rect(ctx, '#FFFFFF', x + 4, 28, width - 8, 2);
      rect(ctx, WOOD_DARK, x + width / 2 - 1, 8, 2, 22);
      rect(ctx, WOOD_DARK, x + 4, 18, width - 8, 2);
      rect(ctx, WOOD_LIGHT, x + 1, 32, width - 2, 3); // sill
      break;
    }
    case 'painting':
      rect(ctx, '#FFC933', x + 4, 8, width - 8, 18);
      rect(ctx, '#7FD858', x + 6, 10, width - 12, 14);
      rect(ctx, '#36B5F0', x + 6, 10, width - 12, 6);
      disc(ctx, '#FFFFFF', x + width / 2, 13, 2);
      break;
    case 'clockFace': {
      const cx = x + width / 2;
      disc(ctx, WOOD_DARK, cx, 20, 18);
      disc(ctx, '#FFF8EC', cx, 20, 16);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        rect(
          ctx,
          p.ink,
          Math.round(cx + Math.cos(a) * 13),
          Math.round(20 + Math.sin(a) * 13),
          2,
          2,
        );
      }
      rect(ctx, p.ink, cx, 9, 1, 11);
      rect(ctx, p.ink, cx, 20, 8, 1);
      disc(ctx, '#E84A8A', cx, 20, 2);
      break;
    }
    case 'starChart':
      rect(ctx, '#FFF4D6', x + 2, 6, width - 4, 26);
      rect(ctx, '#1D2B4F', x + 4, 8, width - 8, 22);
      for (const [sx, sy] of [
        [6, 12],
        [14, 10],
        [22, 16],
        [30, 12],
        [18, 24],
        [10, 22],
      ] as const) {
        rect(ctx, '#FFD23F', x + 4 + sx, 8 + sy - 2, 2, 2);
      }
      rect(ctx, '#A5E8FF', x + 12, 12, 8, 1); // a constellation line
      break;
    case 'fairyLights':
      for (let lx = x; lx < x + width; lx++) {
        const sag = Math.round(Math.sin((((lx - x) % 32) / 32) * Math.PI) * 4);
        rect(ctx, '#2A3550', lx, 4 + sag, 1, 1);
        if ((lx - x) % 6 === 3)
          rect(
            ctx,
            pick(['#FF4D6D', '#FFD23F', '#3DDC97', '#4CC9F0', '#B983FF'], lx),
            lx - 1,
            5 + sag,
            3,
            3,
          );
      }
      break;
    case 'noticeBoard':
      rect(ctx, WOOD_DARK, x + 2, 6, width - 4, 24);
      rect(ctx, '#E8C99A', x + 4, 8, width - 8, 20);
      for (let i = 0; i < 4; i++)
        rect(
          ctx,
          pick(['#FFFFFF', '#FFD23F', '#8FD8FF', '#FF9FCF'], i),
          x + 6 + (i % 2) * 11,
          10 + Math.floor(i / 2) * 9,
          8,
          7,
        );
      break;
  }
}

function drawRug(ctx: CanvasRenderingContext2D, item: Furniture, room: Room): void {
  const x = item.col * TILE;
  const y = item.row * TILE;
  const w = item.w * TILE;
  const h = item.h * TILE;
  const color = room.floor === 'stars' ? '#6C5CE7' : shade(room.wall, -0.3);
  rect(ctx, color, x + 2, y + 2, w - 4, h - 4);
  rect(ctx, shade(color, 0.35), x + 5, y + 5, w - 10, h - 10);
  rect(ctx, color, x + 8, y + 8, w - 16, h - 16);
  for (let i = x + 4; i < x + w - 4; i += 4) {
    rect(ctx, '#FFFFFF', i, y + 1, 1, 1); // fringe
    rect(ctx, '#FFFFFF', i, y + h - 2, 1, 1);
  }
}

function drawRainbowRug(ctx: CanvasRenderingContext2D, item: Furniture): void {
  const x = item.col * TILE;
  const y = item.row * TILE;
  const w = item.w * TILE;
  const h = item.h * TILE;
  const bands = ['#FF4D6D', '#FF8A3D', '#FFD23F', '#3DDC97', '#4CC9F0', '#B983FF'];
  const band = (h - 4) / bands.length;
  bands.forEach((color, i) =>
    rect(ctx, color, x + 2, Math.round(y + 2 + i * band), w - 4, Math.ceil(band)),
  );
  for (let i = x + 4; i < x + w - 4; i += 4) {
    rect(ctx, '#FFFFFF', i, y + 1, 1, 1);
    rect(ctx, '#FFFFFF', i, y + h - 2, 1, 1);
  }
}

function drawExitMat(ctx: CanvasRenderingContext2D): void {
  const { x, y, w } = EXIT_MAT;
  const top = y - 4;
  rect(ctx, '#7A4B3A', x, top, w, 12);
  rect(ctx, '#B8743F', x + 1, top + 1, w - 2, 10);
  // "BYE!" in a tiny pixel font
  const letters: Record<string, readonly string[]> = {
    B: ['110', '101', '110', '101', '110'],
    Y: ['101', '101', '010', '010', '010'],
    E: ['111', '100', '110', '100', '111'],
    '!': ['1', '1', '1', '0', '1'],
  };
  let cx = x + 7;
  for (const ch of 'BYE!') {
    const glyph = letters[ch] ?? [];
    glyph.forEach((row, ry) =>
      [...row].forEach((bit, rx) => {
        if (bit === '1') rect(ctx, '#FFF4D6', cx + rx, top + 3 + ry, 1, 1);
      }),
    );
    cx += (glyph[0]?.length ?? 3) + 1;
  }
}

// ---------------------------------------------------------------------------
// Furniture
// ---------------------------------------------------------------------------

function buildFurniture(item: Furniture, p: WorldPalette): Sprite {
  const W = item.w * TILE;
  const H = item.h * TILE;
  const extra = EXTRA_HEIGHT[item.kind] ?? 0;
  const { canvas, ctx } = makeCanvas(W, H + extra);
  const base = H + extra; // bottom edge
  oval(ctx, 'rgba(29, 43, 79, 0.22)', W / 2, base - 2, W / 2 - 1, 2);
  DRAW[item.kind]?.(ctx, W, base, item, p);
  return sprite(canvas, 0, base);
}

/** How far a piece rises above its floor tiles (it may overlap the wall behind it). */
const EXTRA_HEIGHT: Partial<Record<Furniture['kind'], number>> = {
  bookcase: 10,
  tallShelf: 14,
  wardrobe: 10,
  fireplace: 6,
  lamp: 14,
  plant: 6,
  armchair: 6,
  sofa: 6,
  telescope: 8,
  gears: 6,
  cubbies: 8,
  globe: 8,
  counter: 4,
  bigPlant: 12,
};

type Draw = (
  ctx: CanvasRenderingContext2D,
  w: number,
  base: number,
  item: Furniture,
  p: WorldPalette,
) => void;

/** Rows of colourful book spines. */
function books(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
) {
  let bx = x;
  let i = seed;
  while (bx < x + w - 1) {
    const bw = 2 + (i % 2);
    const bh = h - (i % 3);
    rect(ctx, pick(BOOK_COLORS, i * 7), bx, y + (h - bh), bw, bh);
    rect(ctx, shade(pick(BOOK_COLORS, i * 7), 0.35), bx, y + (h - bh) + 1, 1, 1);
    bx += bw + 1;
    i++;
  }
}

const DRAW: Partial<Record<Furniture['kind'], Draw>> = {
  desk(ctx, w, base) {
    rect(ctx, WOOD_DARK, 1, base - 16, w - 2, 14);
    rect(ctx, WOOD, 1, base - 16, w - 2, 5);
    rect(ctx, WOOD_LIGHT, 1, base - 16, w - 2, 1);
    rect(ctx, '#FFF8EC', 8, base - 15, 10, 3); // open book
    rect(ctx, '#E84A8A', 12, base - 15, 1, 3);
    rect(ctx, '#FFC933', w - 10, base - 20, 6, 4); // desk lamp shade
    rect(ctx, '#2A3550', w - 8, base - 16, 2, 2);
  },
  sofa(ctx, w, base) {
    rect(ctx, '#6C5CE7', 0, base - 18, w, 10);
    rect(ctx, '#5848C9', 0, base - 10, w, 8);
    rect(ctx, '#8E80F5', 2, base - 16, w - 4, 2);
    rect(ctx, '#FFC933', 6, base - 14, 6, 5); // cushion
    rect(ctx, '#FF8FC7', w - 12, base - 14, 6, 5);
  },
  bookcase(ctx, w, base, item) {
    const top = base - item.h * TILE - 10;
    rect(ctx, WOOD_DARK, 0, top, w, base - top - 2);
    for (let y = top + 3; y < base - 6; y += 9) {
      rect(ctx, '#5E3A28', 2, y, w - 4, 8);
      books(ctx, 3, y + 1, w - 6, 7, y + item.col);
    }
  },
  tallShelf(ctx, w, base, item) {
    const top = base - item.h * TILE - 14;
    rect(ctx, WOOD_DARK, 0, top, w, base - top - 2);
    rect(ctx, WOOD, 0, top, w, 2);
    for (let y = top + 3; y < base - 6; y += 8) {
      rect(ctx, '#5E3A28', 2, y, w - 4, 7);
      books(ctx, 3, y + 1, w - 6, 6, y + item.col * 3);
    }
  },
  wardrobe(ctx, w, base, item) {
    const top = base - item.h * TILE - 10;
    rect(ctx, '#18B892', 1, top, w - 2, base - top - 2);
    rect(ctx, shade('#18B892', -0.25), w / 2 - 1, top + 2, 2, base - top - 6);
    rect(ctx, shade('#18B892', 0.3), 3, top + 2, 2, base - top - 6);
    rect(ctx, '#FFC933', w / 2 - 4, top + 14, 2, 3); // handles
    rect(ctx, '#FFC933', w / 2 + 2, top + 14, 2, 3);
    rect(ctx, shade('#18B892', -0.3), 0, top, w, 2);
  },
  fireplace(ctx, w, base, item, p) {
    const top = base - item.h * TILE - 6;
    rect(ctx, '#B4BCCB', 0, top, w, base - top - 2);
    rect(ctx, '#8E97AA', 0, top, w, 3);
    rect(ctx, '#1D2B4F', 6, top + 10, w - 12, base - top - 14);
    rect(ctx, '#FF8A3D', 10, base - 12, w - 20, 6); // fire
    rect(ctx, '#FFD23F', 12, base - 10, w - 24, 4);
    rect(ctx, WOOD_DARK, 8, base - 6, w - 16, 2);
    if (p.season === 'winter') rect(ctx, '#F2453D', 4, top - 2, 4, 6); // a stocking
  },
  plant(ctx, w, base) {
    rect(ctx, '#E8402F', w / 2 - 4, base - 9, 8, 7);
    rect(ctx, '#FF7A55', w / 2 - 4, base - 9, 8, 2);
    disc(ctx, '#2FA866', w / 2, base - 14, 6);
    disc(ctx, '#5CD38A', w / 2 - 2, base - 16, 2);
  },
  armchair(ctx, w, base) {
    rect(ctx, '#FF8A3D', 1, base - 20, w - 2, 12);
    rect(ctx, '#E26A20', 0, base - 12, w, 10);
    rect(ctx, '#FFB070', 3, base - 18, w - 6, 2);
  },
  counter(ctx, w, base) {
    rect(ctx, WOOD_DARK, 0, base - 18, w, 16);
    rect(ctx, WOOD_LIGHT, 0, base - 20, w, 4);
    for (let x = 4; x < w - 4; x += 8) rect(ctx, WOOD, x, base - 14, 6, 10); // panels
    rect(ctx, '#FFC933', w / 2 - 2, base - 24, 4, 4); // a bell
  },
  readingTable(ctx, w, base) {
    rect(ctx, WOOD_DARK, 2, base - 8, 2, 6);
    rect(ctx, WOOD_DARK, w - 4, base - 8, 2, 6);
    rect(ctx, WOOD, 0, base - 13, w, 5);
    rect(ctx, '#3D7BF0', 6, base - 15, 6, 2);
  },
  globe(ctx, w, base) {
    rect(ctx, WOOD_DARK, w / 2 - 1, base - 8, 2, 6);
    rect(ctx, WOOD_DARK, w / 2 - 4, base - 4, 8, 2);
    disc(ctx, '#36B5F0', w / 2, base - 14, 6);
    rect(ctx, '#7FD858', w / 2 - 3, base - 17, 4, 3);
    rect(ctx, '#7FD858', w / 2 + 1, base - 12, 3, 3);
  },
  lamp(ctx, w, base) {
    rect(ctx, '#2A3550', w / 2 - 1, base - 22, 2, 20);
    rect(ctx, '#2A3550', w / 2 - 3, base - 3, 6, 2);
    rect(ctx, '#FFC933', w / 2 - 5, base - 28, 10, 7);
    rect(ctx, '#FFE27A', w / 2 - 4, base - 27, 8, 2);
  },
  telescope(ctx, w, base) {
    rect(ctx, '#2A3550', w / 2 - 6, base - 4, 12, 2);
    rect(ctx, '#2A3550', w / 2 - 1, base - 14, 2, 11);
    for (let i = 0; i < 18; i++)
      rect(
        ctx,
        i < 4 ? '#FFC933' : '#E8EBF5',
        w / 2 - 8 + i,
        base - 30 + Math.round(i * 0.8),
        4,
        3,
      );
  },
  gears(ctx, w, base, item) {
    const top = base - item.h * TILE - 6;
    disc(ctx, '#B4BCCB', 10, top + 14, 9);
    disc(ctx, '#8E97AA', 10, top + 14, 3);
    disc(ctx, '#FFC933', w - 12, top + 22, 7);
    disc(ctx, '#C98E2A', w - 12, top + 22, 2);
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      rect(
        ctx,
        '#B4BCCB',
        Math.round(10 + Math.cos(ang) * 10) - 1,
        Math.round(top + 14 + Math.sin(ang) * 10) - 1,
        3,
        3,
      );
    }
  },
  cubbies(ctx, w, base, item) {
    const top = base - item.h * TILE - 8;
    rect(ctx, WOOD_DARK, 0, top, w, base - top - 2);
    for (let y = top + 2; y < base - 6; y += 8) {
      for (let x = 2; x < w - 4; x += 8) {
        rect(ctx, '#5E3A28', x, y, 7, 7);
        if (hashCell(x, y, item.col) < 0.6)
          rect(ctx, pick(['#FFFFFF', '#FFD23F', '#8FD8FF'], x + y), x + 1, y + 3, 5, 3);
      }
    }
  },
  bigPlant(ctx, w, base) {
    rect(ctx, '#E8402F', w / 2 - 4, base - 9, 8, 7);
    for (const [dx, dy, r] of [
      [-4, -16, 4],
      [4, -18, 4],
      [0, -22, 4],
      [-2, -13, 3],
      [3, -12, 3],
    ] as const) {
      disc(ctx, '#1F8A5A', w / 2 + dx, base + dy, r);
      rect(ctx, '#5CD38A', w / 2 + dx - 1, base + dy - 1, 2, 1);
    }
  },
  foxBed(ctx, w, base) {
    oval(ctx, '#7A4B3A', w / 2, base - 5, 7, 4);
    oval(ctx, '#FFC6A0', w / 2, base - 6, 5, 2);
  },
  mailbags(ctx, w, base) {
    oval(ctx, '#C9A36A', w / 2, base - 7, 6, 5);
    rect(ctx, '#A57F4B', w / 2 - 2, base - 13, 4, 3);
    rect(ctx, '#F2453D', w / 2 - 3, base - 8, 6, 2);
  },
};

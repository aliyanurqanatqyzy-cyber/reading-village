/**
 * Village props (notice board, well, stall…), level signs and barriers.
 * Same approach as sprites.ts: drawn once with rectangles, then reused.
 */
import { TILE } from './constants.js';
import type { BarrierKind } from './map.js';
import type { WorldPalette } from './palette.js';
import { disc, makeCanvas, oval, pick, rect, shade, sprite } from './sprites.js';
import type { Sprite } from './types.js';

// ---------------------------------------------------------------------------
// Tiny 3×5 pixel font for the level number on signs
// ---------------------------------------------------------------------------

const DIGITS: Readonly<Record<string, readonly string[]>> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
};

function drawNumber(
  ctx: CanvasRenderingContext2D,
  color: string,
  value: number,
  x: number,
  y: number,
): void {
  [...String(value)].forEach((digit, i) => {
    DIGITS[digit]?.forEach((row, ry) => {
      [...row].forEach((bit, rx) => {
        if (bit === '1') rect(ctx, color, x + i * 4 + rx, y + ry, 1, 1);
      });
    });
  });
}

// ---------------------------------------------------------------------------
// Village props
// ---------------------------------------------------------------------------

/** The quest board on the square: a wooden frame with pinned notes. */
export function buildNoticeBoard(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(22, 26);
  oval(ctx, p.shadow, 11, 24, 9, 1);
  rect(ctx, p.woodDark, 3, 12, 2, 13);
  rect(ctx, p.woodDark, 17, 12, 2, 13);
  rect(ctx, p.woodDark, 1, 2, 20, 14);
  rect(ctx, '#E8C99A', 2, 3, 18, 12); // cork
  const notes = ['#FFFFFF', '#FFD23F', '#8FD8FF', '#FF9FCF'];
  [
    [3, 4],
    [9, 5],
    [14, 4],
    [5, 10],
    [12, 10],
  ].forEach(([x, y], i) => {
    rect(ctx, pick(notes, i), x ?? 0, y ?? 0, 5, 4);
    rect(ctx, '#E8402F', (x ?? 0) + 2, y ?? 0, 1, 1); // pin
  });
  rect(ctx, p.timber, 0, 0, 22, 3); // little roof
  if (p.snowy) rect(ctx, p.snow, 0, 0, 22, 1);
  return sprite(canvas, 11, 24);
}

/** A post with a crossbar where the owl librarian will sit. */
export function buildPerch(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(14, 28);
  oval(ctx, p.shadow, 7, 26, 5, 1);
  rect(ctx, p.woodDark, 6, 6, 2, 21);
  rect(ctx, p.wood, 1, 6, 12, 2);
  rect(ctx, '#FFC933', 9, 9, 3, 3); // a small lantern hanging from the bar
  rect(ctx, p.metal, 10, 8, 1, 1);
  if (p.snowy) rect(ctx, p.snow, 1, 5, 12, 1);
  return sprite(canvas, 7, 26);
}

export function buildWell(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(20, 26);
  oval(ctx, p.shadow, 10, 23, 9, 2);
  oval(ctx, pick(p.stone, 1), 10, 19, 8, 4);
  oval(ctx, p.waterDark, 10, 18, 5, 2);
  for (let i = 0; i < 6; i++) rect(ctx, p.stoneDark, 3 + i * 3, 21, 1, 2);
  rect(ctx, p.woodDark, 2, 6, 2, 13);
  rect(ctx, p.woodDark, 16, 6, 2, 13);
  for (let y = 0; y < 6; y++)
    rect(ctx, y % 2 ? shade('#E84A8A', -0.2) : '#E84A8A', 1 + (5 - y), y + 1, 18 - (5 - y) * 2, 1);
  rect(ctx, p.metal, 9, 7, 1, 6); // rope
  rect(ctx, p.wood, 8, 12, 3, 3); // bucket
  if (p.snowy) rect(ctx, p.snow, 4, 1, 12, 2);
  return sprite(canvas, 10, 23);
}

/** The market stall: a counter with goods under a striped awning. */
export function buildStall(p: WorldPalette): Sprite {
  const w = 4 * TILE;
  const { canvas, ctx } = makeCanvas(w, 44);
  oval(ctx, p.shadow, w / 2, 41, w / 2 - 2, 2);
  rect(ctx, p.woodDark, 3, 10, 2, 30);
  rect(ctx, p.woodDark, w - 5, 10, 2, 30);
  rect(ctx, p.wood, 2, 28, w - 4, 12); // counter
  rect(ctx, p.woodDark, 2, 28, w - 4, 2);
  for (let x = 6; x < w - 6; x += 8) {
    rect(ctx, pick(['#FF3B3B', '#FFC233', '#7BE06A', '#B36BFF'], x), x, 24, 5, 4); // fruit baskets
    rect(ctx, p.woodDark, x, 27, 5, 1);
  }
  for (let x = 0; x < w; x++) {
    const stripe = Math.floor(x / 6) % 2 === 0 ? '#2EC4B6' : '#FFFFFF';
    rect(ctx, stripe, x, 2, 1, 10);
    if (x % 6 < 4) rect(ctx, stripe, x, 12, 1, 2); // scalloped edge
  }
  rect(ctx, shade('#2EC4B6', -0.3), 0, 2, w, 1);
  if (p.snowy) rect(ctx, p.snow, 0, 1, w, 2);
  return sprite(canvas, w / 2, 41);
}

export function buildBush(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(18, 16);
  oval(ctx, p.shadow, 9, 14, 7, 1);
  disc(ctx, p.leafDark, 9, 8, 6);
  disc(ctx, p.leaf, 8, 7, 5);
  disc(ctx, p.leafLight, 6, 5, 2);
  if (p.snowy) {
    rect(ctx, p.snow, 4, 3, 9, 2);
  } else if (p.flowers.length) {
    for (const [x, y] of [
      [5, 8],
      [11, 6],
      [9, 11],
    ] as const)
      rect(ctx, pick(p.flowers, x + y), x, y, 2, 2);
  }
  return sprite(canvas, 9, 14);
}

export function buildMailbox(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(10, 18);
  oval(ctx, p.shadow, 5, 16, 4, 1);
  rect(ctx, p.woodDark, 4, 8, 2, 9);
  rect(ctx, '#2E6BE6', 1, 2, 8, 7);
  rect(ctx, shade('#2E6BE6', 0.3), 1, 2, 8, 1);
  rect(ctx, '#1D2B4F', 3, 5, 4, 1); // slot
  rect(ctx, '#FF4D6D', 8, 1, 1, 4); // flag
  if (p.snowy) rect(ctx, p.snow, 1, 1, 7, 1);
  return sprite(canvas, 5, 16);
}

/**
 * A signpost. Closed: a padlock and the level the zone needs.
 * Open: a green arrow pointing the way.
 */
export function buildLevelSign(p: WorldPalette, level: number, open: boolean): Sprite {
  const { canvas, ctx } = makeCanvas(18, 24);
  oval(ctx, p.shadow, 9, 22, 5, 1);
  rect(ctx, p.woodDark, 8, 10, 2, 13);
  rect(ctx, p.woodDark, 1, 1, 16, 11);
  rect(ctx, '#FFF4D6', 2, 2, 14, 9);
  if (open) {
    rect(ctx, '#18B892', 4, 5, 8, 3); // arrow shaft
    rect(ctx, '#18B892', 11, 3, 1, 7);
    rect(ctx, '#18B892', 12, 4, 1, 5);
    rect(ctx, '#18B892', 13, 5, 1, 3);
  } else {
    rect(ctx, p.ink, 4, 4, 1, 2); // padlock
    rect(ctx, p.ink, 6, 4, 1, 2);
    rect(ctx, p.ink, 4, 3, 3, 1);
    rect(ctx, '#FFC933', 3, 6, 5, 4);
    drawNumber(ctx, p.ink, level, 10, 4);
  }
  if (p.snowy) rect(ctx, p.snow, 1, 0, 16, 1);
  return sprite(canvas, 9, 22);
}

// ---------------------------------------------------------------------------
// Barriers: each one has a closed and an open look
// ---------------------------------------------------------------------------

/**
 * @param w width in tiles
 * @param h height in tiles
 * The sprite's anchor is the top-left corner of the barrier's tiles.
 */
export function buildBarrier(
  p: WorldPalette,
  kind: BarrierKind,
  w: number,
  h: number,
  open: boolean,
): Sprite {
  switch (kind) {
    case 'gate':
      return buildGate(p, w, h, open);
    case 'bridge':
      return buildBridge(p, w, h, open);
    case 'railBarrier':
      return buildRailBarrier(p, h, open);
    case 'rope':
      return buildRope(p, w, open);
  }
}

function buildGate(p: WorldPalette, w: number, h: number, open: boolean): Sprite {
  const horizontal = w >= h;
  const W = w * TILE;
  const H = h * TILE;
  const { canvas, ctx } = makeCanvas(W + 8, H + 12);
  const ox = 4;
  const oy = 12;
  const post = (x: number, y: number) => {
    rect(ctx, p.woodDark, x, y - 12, 4, 16);
    rect(ctx, p.lamplight, x, y - 13, 4, 2); // painted cap
    if (p.snowy) rect(ctx, p.snow, x, y - 14, 4, 1);
  };
  if (horizontal) {
    post(ox - 3, oy + H - 4);
    post(ox + W - 1, oy + H - 4);
    if (!open) {
      for (let x = ox + 1; x < ox + W - 1; x += 3) rect(ctx, p.wood, x, oy - 2, 2, H);
      rect(ctx, p.woodDark, ox + 1, oy, W - 2, 2);
      rect(ctx, p.woodDark, ox + 1, oy + H - 6, W - 2, 2);
    } else {
      // swung open against the posts
      rect(ctx, p.wood, ox, oy - 2, 3, H);
      rect(ctx, p.wood, ox + W - 3, oy - 2, 3, H);
    }
  } else {
    post(ox + 4, oy + 2);
    post(ox + 4, oy + H - 2);
    if (!open) {
      for (let y = oy + 2; y < oy + H - 2; y += 3) rect(ctx, p.wood, ox + 2, y, 8, 2);
      rect(ctx, p.woodDark, ox + 5, oy + 2, 2, H - 4);
    }
  }
  return sprite(canvas, ox, oy);
}

function buildBridge(p: WorldPalette, w: number, h: number, open: boolean): Sprite {
  const W = w * TILE;
  const H = h * TILE;
  const { canvas, ctx } = makeCanvas(W, H + 6);
  const oy = 4;
  for (let x = 0; x < W; x += 4) {
    const missing = !open && x >= W / 2 - 6 && x < W / 2 + 6; // a broken gap in the middle
    if (missing) continue;
    rect(ctx, p.wood, x, oy, 3, H);
    rect(ctx, p.woodDark, x + 3, oy, 1, H);
  }
  // rails
  rect(ctx, p.woodDark, 0, oy - 2, W, 2);
  rect(ctx, p.woodDark, 0, oy + H - 1, W, 2);
  if (!open) {
    // a "closed" board nailed across, with a red cross
    rect(ctx, p.woodDark, W / 2 - 9, oy + 2, 2, H - 2);
    rect(ctx, '#E8402F', W / 2 - 12, oy + H / 2 - 2, 8, 2);
    rect(ctx, '#E8402F', W / 2 - 9, oy + H / 2 - 5, 2, 8);
  }
  if (p.snowy) rect(ctx, p.snow, 0, oy - 3, W, 1);
  return sprite(canvas, 0, oy);
}

function buildRailBarrier(p: WorldPalette, h: number, open: boolean): Sprite {
  const H = h * TILE;
  const { canvas, ctx } = makeCanvas(TILE, H + 24);
  const oy = 20;
  rect(ctx, p.metal, 6, oy + H - 10, 4, 10); // base
  const stripe = (i: number) => (i % 6 < 3 ? '#E8402F' : '#FFFFFF');
  if (!open) {
    for (let y = 0; y < H; y++) rect(ctx, stripe(y), 7, oy + y, 3, 1);
  } else {
    for (let y = 0; y < H; y++) rect(ctx, stripe(y), 7, oy + H - 10 - y, 3, 1); // raised up
  }
  rect(ctx, '#FFC933', 6, oy + H - 12, 4, 3); // warning light
  return sprite(canvas, 0, oy);
}

function buildRope(p: WorldPalette, w: number, open: boolean): Sprite {
  const W = w * TILE;
  const { canvas, ctx } = makeCanvas(W + 6, 26);
  const oy = 12;
  rect(ctx, p.woodDark, 1, oy - 10, 3, 14);
  rect(ctx, p.woodDark, W + 1, oy - 10, 3, 14);
  if (!open) {
    for (let x = 4; x < W + 1; x++) {
      const sag = Math.round(Math.sin(((x - 4) / (W - 3)) * Math.PI) * 4);
      rect(ctx, '#E8402F', x, oy - 6 + sag, 1, 2);
    }
  } else {
    rect(ctx, '#E8402F', 4, oy - 6, 2, 9); // rope hangs down from the post
  }
  return sprite(canvas, 3, oy);
}

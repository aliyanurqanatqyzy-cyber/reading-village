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

// ---------------------------------------------------------------------------
// Props for the zones that open at level 3 and higher
// ---------------------------------------------------------------------------

export function buildCafeTable(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(24, 28);
  oval(ctx, p.shadow, 12, 26, 10, 2);
  rect(ctx, p.metal, 11, 10, 2, 16); // umbrella pole
  for (let y = 0; y <= 6; y++) {
    const half = Math.round(3 + (y / 6) * 8);
    for (let x = -half; x <= half; x++)
      rect(ctx, Math.floor((x + 12) / 3) % 2 ? '#FFFFFF' : '#E84A8A', 12 + x, y + 2, 1, 1);
  }
  rect(ctx, shade('#E84A8A', -0.3), 1, 9, 22, 1);
  rect(ctx, p.wood, 4, 18, 16, 3); // table top
  rect(ctx, p.woodDark, 4, 21, 16, 1);
  rect(ctx, '#FFFFFF', 6, 16, 3, 2); // a cup
  rect(ctx, '#7A4B3A', 7, 16, 1, 1);
  rect(ctx, '#FFC933', 14, 17, 4, 1); // a book
  rect(ctx, '#3D7BF0', 0, 21, 3, 5); // chairs
  rect(ctx, '#3D7BF0', 21, 21, 3, 5);
  if (p.snowy) rect(ctx, p.snow, 3, 2, 18, 1);
  return sprite(canvas, 12, 26);
}

export function buildFountain(p: WorldPalette): Sprite {
  const w = 4 * TILE + 8;
  const { canvas, ctx } = makeCanvas(w, 92);
  const cx = w / 2;
  // stone rim around the pond (the pond itself is water tiles under it)
  rect(ctx, p.stoneDark, 0, 24, w, 4);
  rect(ctx, pick(p.stone, 0), 0, 22, w, 3);
  rect(ctx, p.stoneDark, 0, 86, w, 4);
  rect(ctx, pick(p.stone, 0), 0, 84, w, 3);
  rect(ctx, p.stoneDark, 0, 22, 4, 68);
  rect(ctx, p.stoneDark, w - 4, 22, 4, 68);
  // the column and its bowl
  rect(ctx, pick(p.stone, 1), cx - 4, 40, 8, 34);
  rect(ctx, p.stoneDark, cx + 2, 40, 2, 34);
  oval(ctx, p.stoneDark, cx, 40, 14, 3);
  oval(ctx, pick(p.stone, 2), cx, 39, 12, 2);
  // water spray
  rect(ctx, p.waterLight, cx - 1, 8, 2, 30);
  for (const [dx, dy] of [
    [-6, 14],
    [6, 14],
    [-10, 24],
    [10, 24],
    [-12, 34],
    [12, 34],
  ] as const) {
    rect(ctx, p.waterLight, cx + dx, dy, 2, 3);
  }
  rect(ctx, '#FFFFFF', cx - 1, 6, 2, 2);
  if (p.snowy) rect(ctx, p.snow, cx - 12, 37, 24, 1);
  return sprite(canvas, cx, 90);
}

export function buildTent(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(32, 30);
  oval(ctx, p.shadow, 16, 28, 15, 2);
  for (let y = 0; y < 22; y++) {
    const half = Math.round(2 + (y / 22) * 14);
    rect(ctx, '#FF8A3D', 16 - half, y + 4, half, 1);
    rect(ctx, '#E26A20', 16, y + 4, half, 1);
  }
  rect(ctx, '#3A2A22', 13, 16, 6, 10); // the opening
  rect(ctx, '#FFC933', 15, 20, 2, 2); // a lantern inside
  rect(ctx, p.woodDark, 15, 0, 2, 5); // pole
  rect(ctx, '#F2453D', 17, 0, 5, 3); // flag
  if (p.snowy) rect(ctx, p.snow, 8, 10, 6, 1);
  return sprite(canvas, 16, 28);
}

export function buildTelescopeStand(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(18, 26);
  oval(ctx, p.shadow, 9, 24, 7, 1);
  rect(ctx, p.metal, 4, 14, 2, 10); // tripod
  rect(ctx, p.metal, 12, 14, 2, 10);
  rect(ctx, p.metal, 8, 12, 2, 12);
  for (let i = 0; i < 14; i++)
    rect(ctx, i < 3 ? '#FFC933' : '#E8EBF5', 2 + i, 12 - Math.round(i * 0.6), 3, 3);
  rect(ctx, '#3D7BF0', 6, 7, 6, 2); // a stripe
  return sprite(canvas, 9, 24);
}

export function buildTrain(p: WorldPalette): Sprite {
  const W = 32;
  const H = 8 * TILE;
  const { canvas, ctx } = makeCanvas(W, H + 6);
  const car = (top: number, height: number, body: string) => {
    rect(ctx, p.shadow, 2, top + 2, W - 2, height);
    rect(ctx, body, 1, top, W - 2, height);
    rect(ctx, shade(body, -0.25), W - 6, top, 5, height);
    rect(ctx, shade(body, 0.3), 1, top, W - 2, 2);
    for (let y = top + 8; y < top + height - 6; y += 12) rect(ctx, p.glass, 5, y, W - 14, 6); // windows
  };
  // engine at the top, with a funnel, then two carriages
  rect(ctx, '#2A3550', 9, 0, 14, 10);
  rect(ctx, '#46557A', 11, 0, 10, 3);
  car(8, 40, '#F2453D');
  rect(ctx, '#FFC933', 12, 12, 8, 4); // the headlamp
  car(52, 34, '#3D7BF0');
  car(90, 36, '#18B892');
  rect(ctx, p.metal, 14, 48, 4, 4); // couplings
  rect(ctx, p.metal, 14, 86, 4, 4);
  if (p.snowy) rect(ctx, p.snow, 2, 8, W - 4, 2);
  return sprite(canvas, W / 2, H + 2);
}

export function buildRoseArch(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(40, 40);
  rect(ctx, p.woodDark, 2, 10, 3, 30);
  rect(ctx, p.woodDark, 35, 10, 3, 30);
  for (let x = 2; x < 38; x++) {
    const y = Math.round(10 - Math.sin(((x - 2) / 35) * Math.PI) * 8);
    rect(ctx, p.leaf, x, y, 1, 4);
  }
  const roses = p.flowers.length ? p.flowers : ['#FF4D6D', '#FFFFFF'];
  for (const [x, y] of [
    [4, 8],
    [10, 4],
    [18, 2],
    [26, 3],
    [33, 7],
    [3, 18],
    [36, 16],
    [3, 28],
    [36, 26],
  ] as const) {
    rect(ctx, pick(roses, x + y), x, y, 3, 3);
  }
  if (p.snowy) rect(ctx, p.snow, 8, 2, 24, 1);
  return sprite(canvas, 20, 38);
}

export function buildChest(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(18, 16);
  oval(ctx, p.shadow, 9, 14, 8, 1);
  rect(ctx, '#B8743F', 1, 5, 16, 9);
  rect(ctx, '#86502B', 1, 2, 16, 5); // lid
  rect(ctx, '#FFC933', 1, 6, 16, 1); // gold band
  rect(ctx, '#FFC933', 7, 6, 4, 4); // lock
  rect(ctx, '#86502B', 8, 7, 2, 2);
  rect(ctx, '#FFE27A', 3, 3, 2, 1);
  if (p.snowy) rect(ctx, p.snow, 1, 1, 16, 1);
  return sprite(canvas, 9, 14);
}

// ---------------------------------------------------------------------------
// Milestone decorations on the square (5, 10 and 25 finished books)
// ---------------------------------------------------------------------------

export function buildPlanter(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(16, 18);
  oval(ctx, p.shadow, 8, 16, 7, 1);
  rect(ctx, '#C94F3D', 2, 10, 12, 6);
  rect(ctx, '#E8735F', 2, 10, 12, 2);
  const flowers = p.flowers.length ? p.flowers : ['#FF4D6D', '#FFD23F', '#3DDC97'];
  for (let i = 0; i < 5; i++) {
    rect(ctx, '#2FA866', 3 + i * 2, 6, 1, 4);
    rect(ctx, pick(flowers, i), 2 + i * 2, 3 + (i % 2), 3, 3);
  }
  return sprite(canvas, 8, 16);
}

/** Bunting strung across the square, from lamp to lamp. */
export function buildBunting(p: WorldPalette): Sprite {
  const w = 12 * TILE;
  const { canvas, ctx } = makeCanvas(w, 20);
  const colors = ['#FF4D6D', '#FFD23F', '#3DDC97', '#4CC9F0', '#B983FF', '#FF8A3D'];
  for (let x = 0; x < w; x++) {
    const sag = Math.round(Math.sin((x / w) * Math.PI) * 8);
    rect(ctx, p.metal, x, 2 + sag, 1, 1);
    if (x % 10 === 4) {
      const c = pick(colors, x / 10);
      for (let i = 0; i < 5; i++) rect(ctx, c, x - 2 + Math.floor(i / 2), 3 + sag + i, 5 - i, 1);
    }
  }
  return sprite(canvas, w / 2, 2);
}

/** A golden statue of an open book, for 25 finished books. */
export function buildBookStatue(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(28, 34);
  oval(ctx, p.shadow, 14, 32, 12, 2);
  rect(ctx, pick(p.stone, 1), 6, 22, 16, 10); // plinth
  rect(ctx, p.stoneDark, 6, 30, 16, 2);
  rect(ctx, p.stoneLight, 6, 22, 16, 1);
  for (let y = 0; y < 12; y++) {
    const lift = Math.round(Math.abs(y - 6) * 0.3);
    rect(ctx, '#E8B931', 2 + lift, 8 + y, 11 - lift, 1); // left page
    rect(ctx, '#C9961C', 15, 8 + y, 11 - lift, 1); // right page
  }
  rect(ctx, '#FFE27A', 4, 10, 8, 1);
  rect(ctx, '#FFE27A', 4, 13, 7, 1);
  rect(ctx, '#8A6510', 13, 8, 2, 13); // spine
  rect(ctx, '#FFF3B0', 13, 2, 2, 4); // a little shine
  return sprite(canvas, 14, 32);
}

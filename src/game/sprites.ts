/**
 * All game art is drawn here with plain rectangles, once, into off-screen canvases.
 * During the game we only copy these finished images, which is very fast.
 */
import { TILE, WORLD_W, WORLD_H } from './constants.js';
import { T } from './map.js';
import { hashCell } from './random.js';
import type { BuildingDef, VillageMap } from './map.js';
import type { TreeColors, WorldPalette } from './palette.js';
import type { Direction, Point, Rect, Sprite } from './types.js';

export interface HouseArt {
  sprite: Sprite;
  /** Window glass rectangles, relative to the sprite (used for night glow later). */
  windows: Rect[];
  /** Top of the chimney, relative to the sprite (used for smoke later). */
  chimney: Point | null;
}

export type PlayerFrames = Record<Direction, Sprite[]>;

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

export function makeCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not supported in this browser.');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function rect(
  ctx: CanvasRenderingContext2D,
  color: string,
  x: number,
  y: number,
  w = 1,
  h = 1,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Pixel-perfect filled circle. */
export function disc(
  ctx: CanvasRenderingContext2D,
  color: string,
  cx: number,
  cy: number,
  r: number,
): void {
  for (let y = -r; y <= r; y++) {
    const half = Math.round(Math.sqrt(r * r - y * y));
    rect(ctx, color, cx - half, cy + y, half * 2 + 1, 1);
  }
}

/** Pixel-perfect filled ellipse. */
export function oval(
  ctx: CanvasRenderingContext2D,
  color: string,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): void {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.5)) ** 2));
    rect(ctx, color, cx - half, cy + y, half * 2 + 1, 1);
  }
}

/** Lighten (amount > 0) or darken (amount < 0) a #rrggbb colour. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const v = (n >> shift) & 255;
    const out = amount >= 0 ? v + (255 - v) * amount : v * (1 + amount);
    return Math.round(out).toString(16).padStart(2, '0');
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/**
 * A sprite is a canvas plus an anchor point. The anchor is where the sprite "stands"
 * (usually bottom centre), so drawing at an entity's feet position just works.
 */
/** Safe array pick that wraps around, so palettes of any length work. */
export function pick(list: readonly string[], index: number, fallback = '#ff00ff'): string {
  return list.length ? (list[index % list.length] ?? fallback) : fallback;
}

export function sprite(canvas: HTMLCanvasElement, anchorX: number, anchorY: number): Sprite {
  return { canvas, anchorX, anchorY, width: canvas.width, height: canvas.height };
}

// ---------------------------------------------------------------------------
// Ground layer (drawn once for the whole map)
// ---------------------------------------------------------------------------

export function buildGround(map: VillageMap, p: WorldPalette): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(WORLD_W, WORLD_H);

  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      const x = c * TILE;
      const y = r * TILE;
      switch (map.tileAt(c, r)) {
        case T.GRASS:
          drawGrass(ctx, p, x, y, c, r);
          break;
        case T.PATH:
          drawStones(ctx, p, x, y, c, r, p.stone, 0);
          break;
        case T.PLAZA:
          drawStones(ctx, p, x, y, c, r, p.plaza, 1);
          break;
        case T.SAND:
          drawSand(ctx, p, x, y, c, r, map);
          break;
        case T.WATER:
        case T.BRIDGE:
          drawWater(ctx, p, x, y, c, r, map);
          break;
        case T.HEDGE:
          drawHedge(ctx, p, x, y, c, r, map);
          break;
        case T.RAIL:
          drawRail(ctx, p, x, y, c);
          break;
        case T.SOIL:
          drawSoil(ctx, p, x, y, c, r);
          break;
      }
    }
  }

  // Soft grass edges overlapping the paths make the ground feel hand-made
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      const type = map.tileAt(c, r);
      if (type === T.PATH || type === T.PLAZA) drawPathEdges(ctx, map, p, c, r);
    }
  }

  for (const item of map.lowProps) {
    const x = item.col * TILE;
    const y = item.row * TILE;
    switch (item.kind) {
      case 'bench':
        drawBench(ctx, p, x, y);
        break;
      case 'campfire':
        drawCampfire(ctx, p, x, y);
        break;
      case 'tulips':
        drawTulips(ctx, p, x, y, item.col);
        break;
      case 'pumpkins':
        drawPumpkins(ctx, p, x, y);
        break;
      case 'shells':
        drawShells(ctx, x, y);
        break;
      case 'leafPile':
        drawLeafPile(ctx, p, x, y);
        break;
      case 'snowPile':
        drawSnowPile(ctx, p, x, y);
        break;
      case 'crates':
        drawCrates(ctx, p, x, y);
        break;
    }
  }

  return canvas;
}

function drawGrass(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  c: number,
  r: number,
): void {
  rect(ctx, p.grass, x, y, TILE, TILE);
  for (let k = 0; k < 4; k++) {
    const gx = x + Math.floor(hashCell(c, r, k) * 15);
    const gy = y + Math.floor(hashCell(c, r, k + 10) * 14);
    rect(ctx, pick(p.grassDetail, k), gx, gy, 1, p.snowy ? 1 : 2);
  }

  const roll = hashCell(c, r, 99);
  if (p.snowy && roll < 0.05) {
    // a little snow drift with a sparkle
    rect(ctx, p.snow, x + 4, y + 9, 7, 2);
    rect(ctx, p.snow, x + 5, y + 8, 4, 1);
    rect(ctx, p.snowShade, x + 4, y + 11, 7, 1);
  } else if (p.flowers.length && roll < 0.06) {
    const color = pick(p.flowers, Math.floor(hashCell(c, r, 7) * p.flowers.length));
    const fx = x + 4 + Math.floor(hashCell(c, r, 3) * 7);
    const fy = y + 4 + Math.floor(hashCell(c, r, 4) * 7);
    rect(ctx, pick(p.grassDetail, 2), fx + 1, fy + 2, 1, 2);
    rect(ctx, color, fx, fy + 1, 3, 1);
    rect(ctx, color, fx + 1, fy, 1, 3);
    rect(ctx, p.lamplight, fx + 1, fy + 1);
  }
}

/** Cobblestones: a staggered 2×2 grid of rounded stones with light and shadow. */
function drawStones(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  c: number,
  r: number,
  colors: readonly string[],
  style: 0 | 1,
): void {
  rect(ctx, p.pathGap, x, y, TILE, TILE);
  const size = style === 1 ? 7 : 6;
  // Clip to this tile so stones that stick out do not paint over neighbours
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, TILE, TILE);
  ctx.clip();
  for (let sr = 0; sr < 2; sr++) {
    const offset = (r * 2 + sr) % 2 === 0 ? 0 : 4;
    for (let sc = -1; sc < 2; sc++) {
      const sx = x + sc * 8 + offset + 1;
      const sy = y + sr * 8 + 1;
      const color = pick(
        colors,
        Math.floor(hashCell(c * 3 + sc, r * 2 + sr, style) * colors.length),
      );
      rect(ctx, color, sx, sy + 1, size, size - 2); // rounded stone: two overlapping rectangles
      rect(ctx, color, sx + 1, sy, size - 2, size);
      rect(ctx, p.stoneLight, sx + 1, sy, 3, 1);
      rect(ctx, p.stoneDark, sx + 1, sy + size - 1, size - 2, 1);
    }
  }
  ctx.restore();
  if (p.snowy && hashCell(c, r, 42) < 0.25) {
    rect(ctx, p.snow, x + 2 + Math.floor(hashCell(c, r, 43) * 10), y + 7, 3, 1);
  }
}

function drawPathEdges(
  ctx: CanvasRenderingContext2D,
  map: VillageMap,
  p: WorldPalette,
  c: number,
  r: number,
): void {
  const x = c * TILE;
  const y = r * TILE;
  const edge = p.snowy ? p.snow : p.grass;
  const isGrass = (cc: number, rr: number) => map.tileAt(cc, rr) === T.GRASS;
  for (let i = 0; i < TILE; i++) {
    const bump = hashCell(c * TILE + i, r, 5) < 0.45 ? 2 : 1;
    if (isGrass(c, r - 1)) rect(ctx, edge, x + i, y, 1, bump);
    if (isGrass(c, r + 1)) rect(ctx, edge, x + i, y + TILE - bump, 1, bump);
    if (isGrass(c - 1, r)) rect(ctx, edge, x, y + i, bump, 1);
    if (isGrass(c + 1, r)) rect(ctx, edge, x + TILE - bump, y + i, bump, 1);
  }
}

function drawSand(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  c: number,
  r: number,
  map: VillageMap,
): void {
  rect(ctx, p.sand, x, y, TILE, TILE);
  for (let k = 0; k < 3; k++) {
    rect(
      ctx,
      p.sandDetail,
      x + Math.floor(hashCell(c, r, k) * 15),
      y + Math.floor(hashCell(c, r, k + 5) * 15),
    );
  }
  if (map.tileAt(c, r + 1) === T.WATER) rect(ctx, p.sandWet, x, y + 12, TILE, 4); // wet sand by the water
  if (p.snowy && hashCell(c, r, 77) < 0.12) {
    // an uneven patch of snow
    const sx = x + 2 + Math.floor(hashCell(c, r, 78) * 8);
    const sy = y + 3 + Math.floor(hashCell(c, r, 79) * 8);
    rect(ctx, p.snow, sx, sy, 5, 1);
    rect(ctx, p.snow, sx + 1, sy - 1, 2, 1);
    rect(ctx, p.snowShade, sx, sy + 1, 5, 1);
  }
}

function drawWater(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  c: number,
  r: number,
  map: VillageMap,
): void {
  const isWet = (cc: number, rr: number) => {
    const type = map.tileAt(cc, rr);
    return type === T.WATER || type === T.BRIDGE;
  };
  // Deeper colour away from every shore
  const deep = isWet(c, r - 2) && isWet(c - 2, r) && isWet(c + 2, r) && isWet(c, r + 2) && r > 62;
  rect(ctx, deep ? p.waterDark : p.water, x, y, TILE, TILE);
  if (hashCell(c, r, 1) < 0.5) {
    const wx = x + Math.floor(hashCell(c, r, 2) * 10);
    const wy = y + Math.floor(hashCell(c, r, 3) * 13);
    rect(ctx, p.waterLight, wx, wy, 4, 1);
  }
  // Foam where the water touches land
  for (let i = 0; i < TILE; i++) {
    const bump = hashCell(c * TILE + i, r, 8) < 0.5 ? 2 : 1;
    if (!isWet(c, r - 1)) rect(ctx, p.foam, x + i, y, 1, bump);
    if (!isWet(c - 1, r)) rect(ctx, p.foam, x, y + i, bump, 1);
    if (!isWet(c + 1, r)) rect(ctx, p.foam, x + TILE - bump, y + i, bump, 1);
    if (!isWet(c, r + 1)) rect(ctx, p.foam, x + i, y + TILE - bump, 1, bump);
  }
  if (p.snowy && !isWet(c, r - 1)) rect(ctx, '#D8E6EC', x, y + 2, TILE, 2); // thin ice at the edge
}

function drawBench(ctx: CanvasRenderingContext2D, p: WorldPalette, x: number, y: number): void {
  const wood = p.wood;
  const dark = p.woodDark;
  rect(ctx, p.shadow, x + 1, y + 13, 14, 2);
  rect(ctx, p.metal, x + 2, y + 9, 2, 5);
  rect(ctx, p.metal, x + 12, y + 9, 2, 5);
  rect(ctx, wood, x + 1, y + 4, 14, 2);
  rect(ctx, wood, x + 1, y + 8, 14, 3);
  rect(ctx, dark, x + 1, y + 6, 14, 1);
  rect(ctx, dark, x + 1, y + 11, 14, 1);
  if (p.snowy) rect(ctx, p.snow, x + 2, y + 8, 6, 1);
}

function drawCampfire(ctx: CanvasRenderingContext2D, p: WorldPalette, x: number, y: number): void {
  const cx = x + 8;
  const cy = y + 9;
  oval(ctx, p.shadow, cx, cy + 1, 7, 4);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const sx = Math.round(cx + Math.cos(angle) * 6) - 1;
    const sy = Math.round(cy + Math.sin(angle) * 4) - 1;
    rect(ctx, pick(p.stone, i % 2 ? 0 : 2), sx, sy, 3, 2);
    rect(ctx, p.stoneLight, sx, sy, 2, 1);
  }
  rect(ctx, p.woodDark, cx - 4, cy - 1, 8, 2);
  rect(ctx, p.trunkDark, cx - 1, cy - 3, 2, 6);
  rect(ctx, '#3A2A22', cx - 2, cy, 4, 1); // ash; the flame is animated later
}

/** A clipped hedge. Edges facing open ground get a rounded, lighter top. */
function drawHedge(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  c: number,
  r: number,
  map: VillageMap,
): void {
  const isHedge = (cc: number, rr: number) => map.tileAt(cc, rr) === T.HEDGE;
  drawGrass(ctx, p, x, y, c, r);
  const top = isHedge(c, r - 1) ? 0 : 2;
  const left = isHedge(c - 1, r) ? 0 : 1;
  const right = isHedge(c + 1, r) ? 0 : 1;
  rect(ctx, p.leafDark, x + left, y + top, TILE - left - right, TILE - top);
  rect(ctx, p.leaf, x + left, y + top, TILE - left - right, TILE - top - 4);
  for (let k = 0; k < 5; k++) {
    const lx = x + 1 + Math.floor(hashCell(c, r, k + 20) * 13);
    const ly = y + top + Math.floor(hashCell(c, r, k + 30) * 8);
    rect(ctx, p.leafLight, lx, ly, 2, 1);
  }
  // Shadow and snow only on the open edges, so a long hedge reads as one shape
  if (!isHedge(c, r + 1)) rect(ctx, p.shadow, x + left, y + TILE - 2, TILE - left - right, 2);
  if (p.snowy) {
    if (top > 0) rect(ctx, p.snow, x + left, y + top, TILE - left - right, 3);
    rect(ctx, p.snow, x + 3 + Math.floor(hashCell(c, r, 41) * 8), y + 6, 3, 1);
  } else if (p.flowers.length && hashCell(c, r, 40) < 0.3) {
    rect(ctx, pick(p.flowers, c + r), x + 6, y + top + 3, 2, 2);
  }
}

/** Gravel with two steel rails and wooden sleepers. */
function drawRail(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  c: number,
): void {
  rect(ctx, p.pathGap, x, y, TILE, TILE);
  for (let k = 0; k < 6; k++) rect(ctx, p.stoneDark, x + ((k * 5 + c * 3) % 15), y + k * 3, 1, 1);
  for (let sy = 1; sy < TILE; sy += 5) rect(ctx, p.woodDark, x, y + sy, TILE, 2);
  const railX = c % 2 === 0 ? x + 10 : x + 4;
  rect(ctx, p.metal, railX, y, 2, TILE);
  rect(ctx, p.metalLight, railX, y, 1, TILE);
}

/** Vegetable garden soil with rows of plants that change with the season. */
function drawSoil(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  c: number,
  r: number,
): void {
  const winter = p.season === 'winter';
  // Two raised rows per tile with a furrow between them
  rect(ctx, winter ? p.snow : '#7A4B3A', x, y, TILE, TILE);
  rect(ctx, winter ? p.snowShade : '#5E3A2C', x, y + 7, TILE, 2);
  rect(ctx, winter ? p.snowShade : '#5E3A2C', x, y + 15, TILE, 1);
  for (const py of [2, 10]) {
    for (const px of [2, 9]) {
      const gx = x + px;
      const gy = y + py;
      switch (p.season) {
        case 'spring':
          rect(ctx, '#58C24A', gx + 1, gy, 1, 3);
          rect(ctx, '#7FE06A', gx, gy + 1, 3, 1);
          break;
        case 'summer': // carrots and cabbages
          if ((c + r + px) % 2) {
            rect(ctx, '#3FBF4F', gx, gy - 1, 4, 3);
            rect(ctx, '#7BE06A', gx + 1, gy, 2, 1);
          } else {
            rect(ctx, '#2E9C36', gx + 1, gy - 1, 2, 2);
            rect(ctx, '#FF7A1A', gx + 1, gy + 1, 2, 3);
          }
          break;
        case 'autumn':
          rect(ctx, '#FF7A1A', gx, gy, 4, 3);
          rect(ctx, '#3E7B2F', gx + 1, gy - 1, 1, 1);
          break;
        case 'winter': // kale tops poking out of the snow
          if ((c + r + px + py) % 3 === 0) {
            rect(ctx, '#2E9C6A', gx + 1, gy + 1, 2, 2);
            rect(ctx, '#7A5CC9', gx + 1, gy + 2, 2, 1);
          }
          break;
      }
    }
  }
}

function drawCrates(ctx: CanvasRenderingContext2D, p: WorldPalette, x: number, y: number): void {
  const crate = (cx: number, cy: number, w: number, h: number) => {
    rect(ctx, p.shadow, cx + 1, cy + h, w, 2);
    rect(ctx, p.wood, cx, cy, w, h);
    rect(ctx, p.woodDark, cx, cy, w, 1);
    rect(ctx, p.woodDark, cx, cy + h - 1, w, 1);
    rect(ctx, p.woodDark, cx + Math.floor(w / 2), cy, 1, h);
  };
  crate(x + 1, y + 6, 8, 7);
  crate(x + 8, y + 8, 7, 6);
  rect(ctx, '#FF3B3B', x + 3, y + 5, 2, 2); // apples on top
  rect(ctx, '#FFC233', x + 5, y + 5, 2, 2);
  if (p.snowy) rect(ctx, p.snow, x + 1, y + 6, 8, 1);
}

/** A small bed of tulips in a wooden frame. */
function drawTulips(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  seed: number,
): void {
  rect(ctx, p.shadow, x + 1, y + 13, 14, 2);
  rect(ctx, p.woodDark, x + 1, y + 9, 14, 5);
  rect(ctx, '#7A4B3A', x + 2, y + 9, 12, 3); // soil
  for (let i = 0; i < 5; i++) {
    const fx = x + 2 + i * 3;
    const color = pick(p.flowers, i + seed);
    rect(ctx, '#2E9C36', fx + 1, y + 5, 1, 5); // stem
    rect(ctx, '#46B84A', fx + 2, y + 7, 1, 1); // leaf
    rect(ctx, color, fx, y + 2 + (i % 2), 3, 3);
    rect(ctx, shade(color, -0.25), fx + 1, y + 2 + (i % 2), 1, 1); // the tulip notch
  }
}

function drawPumpkins(ctx: CanvasRenderingContext2D, p: WorldPalette, x: number, y: number): void {
  const pumpkin = (px: number, py: number, w: number, h: number, color: string) => {
    oval(ctx, p.shadow, px + w / 2, py + h, w / 2, 1);
    rect(ctx, color, px + 1, py, w - 2, h);
    rect(ctx, color, px, py + 1, w, h - 2);
    rect(ctx, shade(color, -0.2), px + Math.floor(w / 2), py + 1, 1, h - 2);
    rect(ctx, shade(color, 0.35), px + 1, py + 1, 1, 2);
    rect(ctx, '#3E7B2F', px + Math.floor(w / 2), py - 2, 1, 2); // stem
  };
  pumpkin(x + 1, y + 7, 8, 6, '#FF7A1A');
  pumpkin(x + 9, y + 9, 6, 5, '#FFC233');
  rect(ctx, '#3E7B2F', x + 7, y + 6, 3, 1); // curly vine
}

function drawShells(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  rect(ctx, '#FF9FCF', x + 3, y + 8, 3, 2);
  rect(ctx, '#FFFFFF', x + 4, y + 8, 1, 1);
  rect(ctx, '#FFD23F', x + 10, y + 5, 2, 2);
  rect(ctx, '#B983FF', x + 8, y + 11, 3, 2);
  rect(ctx, '#FFFFFF', x + 9, y + 11, 1, 1);
}

function drawLeafPile(ctx: CanvasRenderingContext2D, p: WorldPalette, x: number, y: number): void {
  oval(ctx, p.shadow, x + 8, y + 12, 7, 2);
  const leaves = ['#FF7A1A', '#E8402F', '#FFC233', '#E2501E'];
  for (let i = 0; i < 26; i++) {
    const lx = x + 2 + Math.floor(hashCell(x + i, y, 1) * 12);
    const ly = y + 6 + Math.floor(hashCell(x, y + i, 2) * 6) - (lx > x + 4 && lx < x + 12 ? 2 : 0);
    rect(ctx, pick(leaves, i), lx, ly, 2, 1);
  }
}

function drawSnowPile(ctx: CanvasRenderingContext2D, p: WorldPalette, x: number, y: number): void {
  oval(ctx, p.snowShade, x + 8, y + 11, 7, 3);
  oval(ctx, p.snow, x + 7, y + 10, 6, 2);
  rect(ctx, '#FFFFFF', x + 4, y + 9, 2, 1);
}

// ---------------------------------------------------------------------------
// Tall props
// ---------------------------------------------------------------------------

export function buildSunflowers(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(16, 26);
  oval(ctx, p.shadow, 8, 24, 6, 1);
  const flower = (cx: number, top: number) => {
    rect(ctx, '#2E9C36', cx, top + 4, 1, 24 - top - 4); // stem
    rect(ctx, '#46B84A', cx + 1, top + 10, 2, 1);
    rect(ctx, '#46B84A', cx - 2, top + 13, 2, 1);
    disc(ctx, '#FFC928', cx, top + 2, 3); // petals
    rect(ctx, '#FFE27A', cx - 2, top, 1, 1);
    disc(ctx, '#7A4B3A', cx, top + 2, 1); // seeds
  };
  flower(4, 6);
  flower(11, 2);
  flower(8, 9);
  return sprite(canvas, 8, 24);
}

export function buildUmbrella(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(24, 26);
  const cx = 12;
  oval(ctx, p.shadow, cx + 2, 23, 9, 2);
  // striped towel on the sand
  for (let i = 0; i < 6; i++) rect(ctx, i % 2 ? '#FFFFFF' : '#2EC4B6', 15 + i, 18, 1, 6);
  rect(ctx, '#FFFFFF', cx, 6, 1, 18); // pole
  const stripes = ['#FF5A5F', '#FFFFFF', '#FFC928', '#FFFFFF'];
  for (let y = 0; y <= 7; y++) {
    const half = Math.round(2 + (y / 7) * 9);
    for (let x = -half; x <= half; x++)
      rect(ctx, pick(stripes, Math.floor((x + 12) / 3)), cx + x, y + 1, 1, 1);
  }
  rect(ctx, shade('#FF5A5F', -0.3), cx - 11, 8, 23, 1); // scalloped edge
  rect(ctx, '#FFFFFF', cx, 0, 1, 1);
  return sprite(canvas, cx, 23);
}

/** A small fir tree with string lights and a star, for winter gardens. */
export function buildSapling(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(14, 22);
  const cx = 7;
  oval(ctx, p.shadow, cx, 20, 5, 1);
  rect(ctx, '#B92B24', cx - 3, 17, 7, 4); // pot
  rect(ctx, '#FF4D6D', cx - 3, 17, 7, 1);
  for (let y = 3; y <= 16; y++) {
    const half = Math.max(1, Math.round(((y - 3) / 13) * 6));
    rect(ctx, p.leaf, cx - half, y, half * 2 + 1, 1);
    rect(ctx, p.leafDark, cx + 1, y, half, 1);
    if (y % 4 === 0) rect(ctx, p.snow, cx - half, y, half, 1);
  }
  const bulbs: ReadonlyArray<readonly [number, number]> = [
    [-3, 8],
    [2, 10],
    [-1, 13],
    [4, 15],
    [-5, 15],
    [1, 6],
  ];
  bulbs.forEach(([dx, dy], i) =>
    rect(ctx, pick(p.stringLights.length ? p.stringLights : ['#FFD23F'], i), cx + dx, dy, 1, 1),
  );
  rect(ctx, '#FFD23F', cx - 1, 1, 3, 3); // star
  rect(ctx, '#FFF3B0', cx, 0, 1, 5);
  return sprite(canvas, cx, 20);
}

export function buildPine(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(24, 34);
  const cx = 12;
  oval(ctx, p.shadow, cx, 31, 8, 2);
  rect(ctx, p.trunk, cx - 2, 25, 4, 7);
  rect(ctx, p.trunkDark, cx + 1, 25, 1, 7);

  const tiers: ReadonlyArray<readonly [top: number, bottom: number, maxHalf: number]> = [
    [3, 12, 5],
    [8, 19, 8],
    [14, 27, 11],
  ];
  for (const [top, bottom, maxHalf] of tiers) {
    for (let y = top; y <= bottom; y++) {
      const t = (y - top) / (bottom - top);
      const half = Math.max(1, Math.round(t * maxHalf));
      rect(ctx, p.leaf, cx - half, y, half * 2, 1);
      rect(ctx, p.leafDark, cx + 1, y, half - 1, 1);
      if (t > 0.2 && t < 0.7) rect(ctx, p.leafLight, cx - half, y, 1, 1);
      if (p.snowy && t > 0.15 && t < 0.45) rect(ctx, p.snow, cx - half, y, half + 1, 1);
    }
    rect(ctx, p.leafDark, cx - maxHalf, bottom, maxHalf * 2, 1);
    if (p.snowy) rect(ctx, p.snow, cx - maxHalf + 1, bottom - 1, maxHalf, 1);
  }
  rect(ctx, p.snowy ? p.snow : p.leafDark, cx - 1, 2, 2, 2);
  return sprite(canvas, cx, 31);
}

export function buildRoundTree(p: WorldPalette, colors: TreeColors): Sprite {
  const { canvas, ctx } = makeCanvas(26, 32);
  const cx = 13;
  oval(ctx, p.shadow, cx, 29, 9, 2);
  rect(ctx, p.trunk, cx - 2, 18, 4, 12);
  rect(ctx, p.trunkDark, cx + 1, 18, 1, 12);
  rect(ctx, p.trunk, cx - 4, 22, 2, 1);
  disc(ctx, colors.dark, cx, 12, 11);
  disc(ctx, colors.leaf, cx - 1, 11, 10);
  disc(ctx, colors.light, cx - 4, 7, 4);
  disc(ctx, colors.leaf, cx - 2, 9, 3);
  // small clusters of shadow for texture
  for (const [dx, dy] of [
    [4, 3],
    [6, 8],
    [-6, 6],
    [2, 14],
    [-3, 15],
    [7, 13],
  ] as const) {
    rect(ctx, colors.dark, cx + dx, 11 + dy - 6, 2, 1);
  }
  if (colors.dots) {
    // blossoms or fruit
    for (const [dx, dy] of [
      [-5, 4],
      [3, 2],
      [6, 9],
      [-2, 12],
      [-7, 11],
      [1, 7],
      [5, 15],
      [-4, 17],
    ] as const) {
      rect(ctx, colors.dots, cx + dx, dy, 2, 2);
      rect(ctx, shade(colors.dots, -0.25), cx + dx + 1, dy + 1, 1, 1);
    }
  }
  return sprite(canvas, cx, 29);
}

export function buildLamp(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(9, 27);
  oval(ctx, p.shadow, 4, 25, 4, 1);
  rect(ctx, p.metal, 2, 23, 5, 3);
  rect(ctx, p.metal, 3, 9, 2, 15);
  rect(ctx, p.metalLight, 3, 9, 1, 15);
  rect(ctx, p.metal, 1, 8, 7, 1);
  rect(ctx, p.metal, 1, 1, 7, 7);
  rect(ctx, '#FFE9A8', 2, 2, 5, 5); // glass; it glows at night in a later step
  rect(ctx, '#FFFBEA', 2, 2, 2, 2);
  rect(ctx, p.metal, 2, 0, 5, 1);
  rect(ctx, p.metal, 4, 2, 1, 5);
  if (p.snowy) rect(ctx, p.snow, 1, 0, 7, 1);
  return sprite(canvas, 4, 25);
}

export function buildSnowman(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(16, 22);
  oval(ctx, p.shadow, 8, 20, 7, 1);
  disc(ctx, p.snowShade, 8, 14, 6);
  disc(ctx, p.snow, 7, 13, 5);
  disc(ctx, p.snowShade, 8, 6, 4);
  disc(ctx, p.snow, 7, 5, 3);
  rect(ctx, p.ink, 6, 5);
  rect(ctx, p.ink, 9, 5);
  rect(ctx, '#FF7A1A', 8, 6, 3, 1); // carrot nose
  rect(ctx, '#FF4D6D', 3, 9, 10, 2); // bright scarf
  rect(ctx, '#FF4D6D', 10, 11, 2, 3);
  rect(ctx, '#FFD23F', 4, 9, 2, 2);
  rect(ctx, '#FFD23F', 8, 9, 2, 2);
  rect(ctx, p.ink, 8, 13);
  rect(ctx, p.ink, 8, 16);
  rect(ctx, p.trunk, 0, 11, 3, 1);
  rect(ctx, p.trunk, 13, 10, 3, 1);
  rect(ctx, p.ink, 4, 1, 8, 1); // hat brim
  rect(ctx, p.ink, 5, 0, 6, 1);
  return sprite(canvas, 8, 20);
}

export function buildLighthouse(p: WorldPalette): Sprite {
  const { canvas, ctx } = makeCanvas(48, 100);
  const cx = 24;
  const red = '#F2453D';
  const white = '#FFFFFF';
  // rocky base
  oval(ctx, p.stoneDark, cx, 93, 22, 6);
  oval(ctx, pick(p.stone, 0), cx - 1, 91, 20, 5);
  for (const [x, y] of [
    [8, 90],
    [36, 92],
    [16, 95],
    [30, 88],
  ] as const)
    rect(ctx, p.stoneLight, x, y, 4, 1);
  // tapered striped tower
  for (let y = 22; y <= 88; y++) {
    const t = (y - 22) / 66;
    const half = Math.round(7 + t * 4);
    const band = Math.floor((y - 22) / 11) % 2 === 0;
    rect(ctx, band ? white : red, cx - half, y, half * 2, 1);
    rect(ctx, band ? '#D8E0EA' : '#B92B24', cx + half - 3, y, 3, 1);
  }
  rect(ctx, p.woodDark, cx - 3, 78, 6, 10);
  rect(ctx, p.glass, cx - 2, 44, 4, 5);
  rect(ctx, p.glass, cx - 2, 62, 4, 5);
  // gallery and lantern room
  rect(ctx, p.metal, cx - 11, 20, 22, 3);
  rect(ctx, p.metal, cx - 11, 16, 1, 4);
  rect(ctx, p.metal, cx + 10, 16, 1, 4);
  rect(ctx, p.metal, cx - 6, 9, 12, 11);
  rect(ctx, '#FFE9A8', cx - 5, 10, 10, 9);
  rect(ctx, p.metal, cx - 1, 10, 2, 9);
  for (let y = 2; y <= 9; y++) {
    const half = Math.round(((y - 2) / 7) * 7);
    rect(ctx, red, cx - half, y, half * 2 + 1, 1);
  }
  if (p.snowy) {
    rect(ctx, p.snow, cx - 3, 3, 6, 2);
    rect(ctx, p.snow, cx - 11, 19, 22, 1);
  }
  return sprite(canvas, cx, 93);
}

// ---------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------

/**
 * Draws one building. Returns the sprite plus the positions of windows and chimney
 * (relative to the sprite), which the lighting and smoke will use later.
 */
export function buildHouse(b: BuildingDef, p: WorldPalette): HouseArt {
  const W = b.w * TILE;
  const footH = b.h * TILE;
  const extraTop = b.style === 'tower' ? 26 : b.style === 'dome' ? 10 : 12;
  const over = 2;
  const { canvas, ctx } = makeCanvas(W + over * 2, footH + extraTop);
  const left = over;
  const right = over + W;
  const bottom = canvas.height;
  const wallH = b.style === 'tower' ? footH - 2 : Math.round(footH * 0.5);
  const wallTop = bottom - wallH;
  const windows = [];
  let chimney = null;

  // Ground shadow on the right side gives a sense of volume
  rect(ctx, p.shadow, right - 2, wallTop + 4, 2, wallH - 4);

  // Walls: planks for houses, stone blocks for the tower
  const wallDark = shade(b.wall, -0.12);
  rect(ctx, b.wall, left, wallTop, W, wallH);
  if (b.style === 'tower') {
    for (let y = wallTop + 5; y < bottom - 3; y += 6) {
      rect(ctx, wallDark, left, y, W, 1);
      const shift = ((y - wallTop) / 6) % 2 ? 0 : 6;
      for (let x = left + shift; x < right; x += 12) rect(ctx, wallDark, x, y - 5, 1, 5);
    }
  } else {
    for (let y = wallTop + 4; y < bottom - 3; y += 4)
      rect(ctx, shade(b.wall, -0.06), left, y, W, 1);
    rect(ctx, p.timber, left, wallTop, 2, wallH);
    rect(ctx, p.timber, right - 2, wallTop, 2, wallH);
  }
  rect(ctx, p.foundation, left, bottom - 4, W, 4);
  rect(ctx, p.foundationDark, left, bottom - 1, W, 1);

  // Roof
  if (b.style === 'gable')
    chimney = drawGableRoof(ctx, b, p, left - over, W + over * 2, 4, wallTop);
  if (b.style === 'tower') drawSpire(ctx, b, p, left, W, wallTop);
  if (b.style === 'dome') drawDome(ctx, b, p, left, W, wallTop);

  // Door
  const doorW = 10;
  const doorH = 14;
  const dx = left + W / 2 - doorW / 2;
  const dy = bottom - doorH - 1;
  rect(ctx, p.timber, dx - 1, dy - 1, doorW + 2, doorH + 1);
  const doorDark = shade(b.doorColor, -0.25);
  rect(ctx, b.doorColor, dx, dy, doorW, doorH);
  rect(ctx, doorDark, dx + 3, dy, 1, doorH);
  rect(ctx, doorDark, dx + 6, dy, 1, doorH);
  rect(ctx, shade(b.doorColor, 0.3), dx + 1, dy + 1, 1, doorH - 2);
  rect(ctx, p.timber, dx, dy, 1, 1);
  rect(ctx, p.timber, dx + doorW - 1, dy, 1, 1);
  rect(ctx, p.lamplight, dx + 8, dy + 8);
  rect(ctx, p.foundationDark, dx - 1, bottom - 1, doorW + 2, 1);

  // Windows on both sides of the door
  const winW = 10;
  const winH = 9;
  const winY = b.style === 'tower' ? bottom - 30 : wallTop + Math.floor((wallH - winH) / 2) - 2;
  const sideSpace = (W - doorW) / 2 - 6;
  const perSide = Math.max(1, Math.floor(sideSpace / 24));
  for (let i = 0; i < perSide; i++) {
    const step = sideSpace / perSide;
    const offset = Math.round(4 + step * i + (step - winW) / 2);
    for (const wx of [left + offset, right - offset - winW]) {
      drawWindow(ctx, p, wx, winY, winW, winH);
      windows.push({ x: wx + 1, y: winY + 1, w: winW - 2, h: winH - 2 });
      if (p.snowy) rect(ctx, p.snow, wx - 1, winY + winH, winW + 2, 1);
      else if (p.flowers.length && b.style !== 'tower') {
        rect(ctx, b.doorColor, wx - 1, winY + winH, winW + 2, 2);
        for (let f = 0; f < 4; f++) rect(ctx, pick(p.flowers, f), wx + 1 + f * 2, winY + winH - 1);
      }
    }
  }

  // A small hanging sign in the building's colour, next to the door
  rect(ctx, p.timber, dx + doorW + 3, dy - 2, 6, 1);
  rect(ctx, p.timber, dx + doorW + 4, dy - 1, 1, 2);
  rect(ctx, b.roof, dx + doorW + 3, dy + 1, 6, 5);
  rect(ctx, p.lamplight, dx + doorW + 5, dy + 3, 2, 1);

  if (p.stringLights.length) drawStringLights(ctx, p, left - 1, right + 1, wallTop + 1, b.col);

  return {
    sprite: sprite(canvas, over, extraTop), // anchor = top-left corner of the footprint
    windows,
    chimney,
  };
}

/** A sagging wire with coloured bulbs, hung under the edge of the roof. */
function drawStringLights(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x0: number,
  x1: number,
  y: number,
  seed: number,
): void {
  const span = 16; // distance between hooks
  for (let x = x0; x <= x1; x++) {
    const t = ((x - x0) % span) / span;
    const sag = Math.round(Math.sin(t * Math.PI) * 3);
    rect(ctx, p.metal, x, y + sag, 1, 1);
    if ((x - x0) % 4 === 2) {
      const bulb = pick(p.stringLights, Math.floor((x - x0) / 4) + seed);
      rect(ctx, bulb, x - 1, y + sag + 1, 2, 2);
      rect(ctx, shade(bulb, 0.6), x - 1, y + sag + 1, 1, 1);
    }
  }
}

function drawWindow(
  ctx: CanvasRenderingContext2D,
  p: WorldPalette,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  rect(ctx, p.timber, x, y, w, h);
  rect(ctx, p.glass, x + 1, y + 1, w - 2, h - 2);
  rect(ctx, p.glassLight, x + 1, y + 1, 3, 2);
  rect(ctx, p.timber, x + Math.floor(w / 2), y + 1, 1, h - 2);
  rect(ctx, p.timber, x + 1, y + Math.floor(h / 2), w - 2, 1);
}

function drawGableRoof(
  ctx: CanvasRenderingContext2D,
  b: BuildingDef,
  p: WorldPalette,
  x0: number,
  w: number,
  top: number,
  bottom: number,
): Point {
  const dark = shade(b.roof, -0.25);
  const light = shade(b.roof, 0.18);
  const height = bottom - top;

  // Chimney first, so the roof edge overlaps its base
  const chimneyX = x0 + Math.round(w * 0.7);
  rect(ctx, p.foundationDark, chimneyX, 0, 8, 12);
  rect(ctx, p.foundation, chimneyX, 0, 6, 12);
  rect(ctx, p.metal, chimneyX - 1, 0, 10, 2);
  if (p.snowy) rect(ctx, p.snow, chimneyX - 1, 0, 10, 1);

  for (let y = 0; y < height; y++) {
    const inset = Math.max(0, 3 - y);
    const band = y % 5 === 4;
    rect(ctx, band ? dark : b.roof, x0 + inset, top + y, w - inset * 2, 1);
  }
  // shingle joints, staggered in every row of tiles
  for (let y = 0; y < height - 1; y += 5) {
    const shift = (y / 5) % 2 ? 3 : 0;
    for (let x = x0 + 3 + shift; x < x0 + w - 3; x += 7) rect(ctx, dark, x, top + y + 1, 1, 3);
  }
  rect(ctx, light, x0 + 4, top, w - 8, 1);
  rect(ctx, shade(b.roof, -0.4), x0, bottom - 1, w, 1);
  rect(ctx, p.shadow, x0 + 2, bottom, w - 4, 2);

  if (p.snowy) {
    const snowRows = Math.round(height * 0.5);
    for (let y = 0; y < snowRows; y++) {
      const inset = Math.max(0, 3 - y);
      rect(ctx, y % 5 === 4 ? p.snowShade : p.snow, x0 + inset, top + y, w - inset * 2, 1);
    }
    for (let x = x0 + 1; x < x0 + w - 1; x += 2) {
      const drip = 1 + Math.floor(hashCell(x, b.col, 3) * 3);
      rect(ctx, p.snow, x, top + snowRows, 2, drip);
    }
  }

  return { x: chimneyX + 3, y: 0 };
}

function drawSpire(
  ctx: CanvasRenderingContext2D,
  b: BuildingDef,
  p: WorldPalette,
  left: number,
  w: number,
  wallTop: number,
): void {
  const dark = shade(b.roof, -0.25);
  const cx = left + w / 2;
  for (let y = 0; y < wallTop; y++) {
    const half = Math.round(2 + (y / wallTop) * (w / 2 + 1));
    rect(ctx, y % 4 === 3 ? dark : b.roof, cx - half, y, half * 2, 1);
    rect(ctx, dark, cx, y, half, 1);
    if (p.snowy && y < wallTop * 0.4) rect(ctx, p.snow, cx - half, y, half, 1);
  }
  rect(ctx, p.lamplight, cx - 1, 0, 2, 2); // weather vane tip
  // Clock face
  const clockY = wallTop + 16;
  disc(ctx, p.timber, cx, clockY, 11);
  disc(ctx, '#EEF0E6', cx, clockY, 10);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    rect(ctx, p.ink, Math.round(cx + Math.cos(a) * 8), Math.round(clockY + Math.sin(a) * 8));
  }
  rect(ctx, p.ink, cx, clockY - 7, 1, 7); // minute hand
  rect(ctx, p.ink, cx, clockY, 5, 1); // hour hand
  rect(ctx, b.roof, cx - 1, clockY - 1, 3, 3);
}

function drawDome(
  ctx: CanvasRenderingContext2D,
  b: BuildingDef,
  p: WorldPalette,
  left: number,
  w: number,
  wallTop: number,
): void {
  const cx = left + w / 2;
  const base = wallTop - 3;
  const radius = Math.min(w / 2 - 10, base - 1);
  const domeColor = '#B9C3CC';
  rect(ctx, b.roof, left, wallTop - 6, w, 6);
  rect(ctx, shade(b.roof, -0.3), left, wallTop - 1, w, 1);
  for (let y = -radius; y <= 0; y++) {
    const half = Math.round(Math.sqrt(radius * radius - y * y));
    rect(ctx, domeColor, cx - half, base + y, half * 2, 1);
    rect(ctx, '#97A3AE', cx + Math.round(half * 0.4), base + y, Math.round(half * 0.6), 1);
    if (p.snowy && y < -radius * 0.55) rect(ctx, p.snow, cx - half, base + y, half * 2, 1);
  }
  for (const k of [-0.6, 0.6]) {
    for (let y = -radius + 4; y <= 0; y++) {
      const half = Math.sqrt(radius * radius - y * y);
      rect(ctx, '#8A96A2', Math.round(cx + half * k), base + y);
    }
  }
  // Telescope slit, with the telescope peeking out
  rect(ctx, p.ink, cx - 3, base - radius + 3, 6, radius - 3);
  rect(ctx, p.lamplight, cx - 1, base - radius - 1, 3, 9);
  rect(ctx, shade(p.lamplight, -0.3), cx + 1, base - radius - 1, 1, 9);
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------

const PLAYER = {
  hair: '#4A3428',
  hairLight: '#6A4B39',
  skin: '#EBC29B',
  blush: '#E39A9A',
  coat: '#3A5683',
  coatDark: '#2B4166',
  scarf: '#F2B84B',
  scarfDark: '#C98E2A',
  pants: '#2F2B3A',
  boots: '#5A3B2E',
  eye: '#23334F',
  bag: '#8A5A3B',
  bagDark: '#6B4530',
};

export const PLAYER_DIRECTIONS = ['down', 'up', 'left', 'right'];

/**
 * Builds 4 walk frames for each direction. Frame 0 and 2 = standing, 1 and 3 = steps.
 */
export function buildPlayerFrames(): PlayerFrames {
  const frames: PlayerFrames = { down: [], up: [], left: [], right: [] };
  for (let f = 0; f < 4; f++) {
    for (const dir of ['down', 'up', 'right'] as const) {
      const { canvas, ctx } = makeCanvas(16, 22);
      drawPlayer(ctx, dir, f);
      frames[dir].push(sprite(canvas, 8, 21));
    }
    // Left is a mirror image of right
    const { canvas, ctx } = makeCanvas(16, 22);
    ctx.translate(16, 0);
    ctx.scale(-1, 1);
    const right = frames.right[f];
    if (right) ctx.drawImage(right.canvas, 0, 0);
    frames.left.push(sprite(canvas, 8, 21));
  }
  return frames;
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  dir: 'down' | 'up' | 'right',
  frame: number,
): void {
  const c = PLAYER;
  const stepping = frame % 2 === 1;
  const lift = frame === 1 ? 'left' : frame === 3 ? 'right' : null;
  const bob = stepping ? 1 : 0; // body dips slightly on each step
  const r = (color: string, x: number, y: number, w: number, h: number) =>
    rect(ctx, color, x, y + bob, w, h);

  // Shadow on the ground
  oval(ctx, 'rgba(35, 51, 79, 0.28)', 8, 20, 5, 1);

  if (dir === 'right') {
    // legs: front and back leg swing horizontally
    const front = lift === 'left' ? 2 : lift === 'right' ? -1 : 0;
    rect(ctx, c.pants, 6 - front, 16, 2, 3);
    rect(ctx, c.boots, 6 - front, 19, 3, 2);
    rect(ctx, c.pants, 8 + front, 16, 2, 3);
    rect(ctx, c.boots, 8 + front, 19, 3, 2);
    // backpack, body, arm
    r(c.bag, 3, 10, 3, 6);
    r(c.bagDark, 3, 15, 3, 1);
    r(c.coat, 5, 10, 6, 7);
    r(c.coatDark, 5, 16, 6, 1);
    r(c.coatDark, 8, 11 + (stepping ? 1 : 0), 2, 4);
    r(c.skin, 8, 15 + (stepping ? 1 : 0), 2, 1);
    // scarf with a tail blowing back
    r(c.scarf, 5, 9, 7, 2);
    r(c.scarfDark, 4, 10, 2, 3);
    // head in profile
    r(c.skin, 6, 3, 6, 6);
    r(c.hair, 5, 1, 7, 3);
    r(c.hair, 5, 3, 3, 4);
    r(c.hairLight, 7, 1, 3, 1);
    r(c.eye, 10, 5, 1, 2);
    r(c.blush, 10, 7, 1, 1);
    return;
  }

  // legs for front and back views
  const leftLeg = lift === 'left' ? 2 : 3;
  const rightLeg = lift === 'right' ? 2 : 3;
  rect(ctx, c.pants, 5, 16, 2, leftLeg);
  rect(ctx, c.boots, 5, 16 + leftLeg, 2, 2);
  rect(ctx, c.pants, 9, 16, 2, rightLeg);
  rect(ctx, c.boots, 9, 16 + rightLeg, 2, 2);

  // arms swing opposite to the legs
  const leftArm = lift === 'right' ? 1 : 0;
  const rightArm = lift === 'left' ? 1 : 0;
  r(c.coatDark, 3, 10 + leftArm, 2, 5);
  r(c.skin, 3, 15 + leftArm, 2, 1);
  r(c.coatDark, 11, 10 + rightArm, 2, 5);
  r(c.skin, 11, 15 + rightArm, 2, 1);

  r(c.coat, 4, 10, 8, 7);
  r(c.coatDark, 4, 16, 8, 1);

  if (dir === 'up') {
    r(c.bag, 5, 10, 6, 6);
    r(c.bagDark, 5, 15, 6, 1);
    r(c.bagDark, 7, 12, 2, 1);
    r(c.scarf, 4, 9, 8, 2);
    r(c.scarfDark, 9, 11, 2, 3);
    r(c.hair, 4, 1, 8, 8);
    r(c.hairLight, 6, 2, 4, 1);
    r(c.hair, 3, 4, 1, 3);
    r(c.hair, 12, 4, 1, 3);
    return;
  }

  // facing down
  r(c.coatDark, 8, 11, 1, 5); // coat opening
  r(c.scarf, 4, 9, 8, 2);
  r(c.scarfDark, 9, 11, 2, 3);
  r(c.skin, 4, 3, 8, 6);
  r(c.hair, 4, 1, 8, 3);
  r(c.hair, 3, 3, 2, 4);
  r(c.hair, 11, 3, 2, 4);
  r(c.hair, 5, 4, 3, 1); // fringe
  r(c.hairLight, 6, 1, 4, 1);
  r(c.eye, 6, 5, 1, 2);
  r(c.eye, 9, 5, 1, 2);
  r(c.blush, 5, 7, 1, 1);
  r(c.blush, 10, 7, 1, 1);
}

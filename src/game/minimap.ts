import { TILE } from './constants.js';
import { T, ZONES, type VillageMap } from './map.js';
import type { WorldPalette } from './palette.js';
import type { Point } from './types.js';

/** Pixels per tile on the small map. */
export const MINIMAP_SCALE = 2;

/**
 * Draws a simple overview of the world: ground colours, building roofs and fog over locked zones.
 * Built once per level; each frame only the view box and the player dot are drawn on top.
 */
export function buildMinimapBase(
  map: VillageMap,
  palette: WorldPalette,
  level: number,
  scale = MINIMAP_SCALE,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = map.cols * scale;
  canvas.height = map.rows * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const colors: Record<number, string> = {
    [T.GRASS]: palette.grass,
    [T.PATH]: palette.stone[0] ?? '#cccccc',
    [T.PLAZA]: palette.plaza[0] ?? '#dddddd',
    [T.SAND]: palette.sand,
    [T.WATER]: palette.water,
    [T.HEDGE]: palette.leafDark,
    [T.BRIDGE]: palette.wood,
    [T.RAIL]: palette.metal,
    [T.SOIL]: '#7A4B3A',
  };
  const locked = ZONES.map((z) => z.level > level);
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      ctx.fillStyle = colors[map.tileAt(c, r)] ?? palette.grass;
      ctx.fillRect(c * scale, r * scale, scale, scale);
    }
  }
  for (const b of map.buildings) {
    ctx.fillStyle = b.roof;
    ctx.fillRect(b.col * scale, b.row * scale, b.w * scale, b.h * scale);
  }
  ctx.fillStyle = 'rgba(220, 226, 244, 0.85)';
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (locked[map.zoneOf[r * map.cols + c] ?? 0])
        ctx.fillRect(c * scale, r * scale, scale, scale);
    }
  }
  return canvas;
}

/** The small map in the corner: the base image, the visible area and a dot for the player. */
export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  base: HTMLCanvasElement,
  player: Point,
  view: { x: number; y: number; width: number; height: number } | null,
): void {
  const s = MINIMAP_SCALE / TILE;
  ctx.drawImage(base, 0, 0);
  if (view) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(view.x * s) + 0.5,
      Math.round(view.y * s) + 0.5,
      Math.round(view.width * s),
      Math.round(view.height * s),
    );
  }
  ctx.fillStyle = '#1D2B4F';
  ctx.fillRect(Math.round(player.x * s) - 3, Math.round(player.y * s) - 3, 6, 6);
  ctx.fillStyle = '#FFC933';
  ctx.fillRect(Math.round(player.x * s) - 2, Math.round(player.y * s) - 2, 4, 4);
}

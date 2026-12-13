import { TILE } from './constants.js';
import { ZONES, type VillageMap } from './map.js';
import { hashCell } from './random.js';
import { makeCanvas } from './sprites.js';

/** How many tiles deep the fog fades in from its edge. */
const FADE_TILES = 3;

/**
 * Draws soft clouds over every zone the player cannot enter yet.
 * Built once per level change, then drawn as a single image each frame.
 * Returns null when nothing is locked.
 */
export function buildFog(map: VillageMap, level: number, tint: string): HTMLCanvasElement | null {
  const lockedZone = ZONES.map((z) => z.level > level);
  const locked = (c: number, r: number) => {
    if (c < 0 || r < 0 || c >= map.cols || r >= map.rows) return true;
    return lockedZone[map.zoneOf[r * map.cols + c] ?? 0] === true;
  };

  // Distance (in tiles, up to FADE_TILES) from each locked tile to open ground
  const depth = new Uint8Array(map.cols * map.rows);
  let any = false;
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (!locked(c, r)) continue;
      any = true;
      let d = FADE_TILES;
      for (let k = 1; k < FADE_TILES && d === FADE_TILES; k++) {
        if (!locked(c - k, r) || !locked(c + k, r) || !locked(c, r - k) || !locked(c, r + k)) d = k;
      }
      depth[r * map.cols + c] = d;
    }
  }
  if (!any) return null;

  const { canvas, ctx } = makeCanvas(map.cols * TILE, map.rows * TILE);
  ctx.fillStyle = tint;
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      const d = depth[r * map.cols + c] ?? 0;
      if (d === 0) continue;
      const x = c * TILE;
      const y = r * TILE;
      if (d >= FADE_TILES) {
        ctx.fillRect(x, y, TILE, TILE);
        continue;
      }
      // Near the edge: a few round puffs instead of a solid square
      const puffs = d + 1;
      for (let k = 0; k < puffs; k++) {
        const px = x + 3 + hashCell(c, r, k) * 10;
        const py = y + 3 + hashCell(c, r, k + 7) * 10;
        const radius = 4 + d * 2 + hashCell(c, r, k + 13) * 3;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return canvas;
}

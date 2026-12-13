import { TILE } from './constants.js';

/** How far (in px) the game may slide the player sideways to help them round a corner. */
const CORNER_NUDGE = 5;

/**
 * Creates a collision world from map data.
 * Blocked tiles are checked by grid lookup; small rectangles are stored in per-tile buckets,
 * so each check only looks at the few rectangles near the player.
 *
 * @param {{ cols: number, rows: number, blocked: Uint8Array, rects: Array<{x:number,y:number,w:number,h:number}> }} map
 */
export function createCollisionWorld({ cols, rows, blocked, rects }) {
  const worldW = cols * TILE;
  const worldH = rows * TILE;
  const buckets = new Map();

  for (const rect of rects) {
    forEachCell(rect.x, rect.y, rect.w, rect.h, (c, r) => {
      const key = r * cols + c;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(rect);
    });
  }

  /** True if the box overlaps a wall, a solid prop or the edge of the world. */
  function isBlocked(x, y, w, h) {
    if (x < 0 || y < 0 || x + w > worldW || y + h > worldH) return true;
    let hit = false;
    forEachCell(x, y, w, h, (c, r) => {
      if (hit) return;
      const key = r * cols + c;
      if (blocked[key]) {
        hit = true;
        return;
      }
      const list = buckets.get(key);
      if (list && list.some((o) => overlaps(x, y, w, h, o))) hit = true;
    });
    return hit;
  }

  const boxOf = (body, x, y) => [x - body.halfW, y - body.height, body.halfW * 2, body.height];
  const freeAt = (body, x, y) => !isBlocked(...boxOf(body, x, y));

  /**
   * Moves one axis in steps of at most 1 px so fast movement never skips through thin walls.
   * @returns {boolean} true if the full distance was travelled
   */
  function moveAxis(body, distance, axis) {
    const steps = Math.ceil(Math.abs(distance));
    if (steps === 0) return true;
    const step = distance / steps;

    for (let i = 0; i < steps; i++) {
      const nx = axis === 'x' ? body.x + step : body.x;
      const ny = axis === 'y' ? body.y + step : body.y;
      if (freeAt(body, nx, ny)) {
        body.x = nx;
        body.y = ny;
        continue;
      }
      if (!nudgeAroundCorner(body, nx, ny, axis)) return false;
    }
    return true;
  }

  /** If a small sideways shift opens the way, take one pixel of that shift. */
  function nudgeAroundCorner(body, nx, ny, axis) {
    for (let offset = 1; offset <= CORNER_NUDGE; offset++) {
      for (const sign of [-1, 1]) {
        const sx = axis === 'y' ? nx + offset * sign : nx;
        const sy = axis === 'x' ? ny + offset * sign : ny;
        if (!freeAt(body, sx, sy)) continue;
        const px = axis === 'y' ? body.x + sign : body.x;
        const py = axis === 'x' ? body.y + sign : body.y;
        if (!freeAt(body, px, py)) continue;
        body.x = px;
        body.y = py;
        return true;
      }
    }
    return false;
  }

  /**
   * Moves a body (position = centre of its feet) by dx/dy, sliding along walls.
   * @param {{ x: number, y: number, halfW: number, height: number }} body
   */
  function moveBody(body, dx, dy) {
    const movedX = dx === 0 || moveAxis(body, dx, 'x');
    const movedY = dy === 0 || moveAxis(body, dy, 'y');
    return movedX && movedY;
  }

  return { isBlocked, moveBody, rects, blocked, cols };
}

function forEachCell(x, y, w, h, callback) {
  const c0 = Math.floor(x / TILE);
  const r0 = Math.floor(y / TILE);
  const c1 = Math.floor((x + w - 0.001) / TILE);
  const r1 = Math.floor((y + h - 0.001) / TILE);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) callback(c, r);
  }
}

function overlaps(x, y, w, h, o) {
  return x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + h > o.y;
}

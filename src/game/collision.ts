import { TILE } from './constants.js';
import type { Body, Rect } from './types.js';

/** How far (in px) the game may slide the player sideways to help them round a corner. */
const CORNER_NUDGE = 5;

export interface CollisionSource {
  cols: number;
  rows: number;
  blocked: Uint8Array;
  rects: Rect[];
}

export interface CollisionWorld {
  isBlocked(x: number, y: number, w: number, h: number): boolean;
  /** Moves a body by dx/dy, sliding along walls. Returns true if it moved the full distance. */
  moveBody(body: Body, dx: number, dy: number): boolean;
  /** Replaces the tiles locked by the player's level (zones and closed gates). */
  setLocked(mask: Uint8Array): void;
  readonly cols: number;
  readonly blocked: Uint8Array;
  readonly locked: Uint8Array;
  readonly rects: readonly Rect[];
}

type Axis = 'x' | 'y';

/**
 * Creates a collision world from map data.
 * Blocked tiles are checked by grid lookup; small rectangles are stored in per-tile buckets,
 * so each check only looks at the few rectangles near the player.
 */
export function createCollisionWorld({
  cols,
  rows,
  blocked,
  rects,
}: CollisionSource): CollisionWorld {
  const worldW = cols * TILE;
  const worldH = rows * TILE;
  const buckets = new Map<number, Rect[]>();
  let locked: Uint8Array = new Uint8Array(cols * rows);

  for (const rect of rects) {
    const [c0, r0, c1, r1] = cellRange(rect.x, rect.y, rect.w, rect.h);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const key = r * cols + c;
        const list = buckets.get(key);
        if (list) list.push(rect);
        else buckets.set(key, [rect]);
      }
    }
  }

  function isBlocked(x: number, y: number, w: number, h: number): boolean {
    if (x < 0 || y < 0 || x + w > worldW || y + h > worldH) return true;
    const [c0, r0, c1, r1] = cellRange(x, y, w, h);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const key = r * cols + c;
        if (blocked[key] || locked[key]) return true;
        const list = buckets.get(key);
        if (list?.some((o) => overlaps(x, y, w, h, o))) return true;
      }
    }
    return false;
  }

  const freeAt = (body: Body, x: number, y: number) =>
    !isBlocked(x - body.halfW, y - body.height, body.halfW * 2, body.height);

  /** Moves one axis in steps of at most 1 px so fast movement never skips through thin walls. */
  function moveAxis(body: Body, distance: number, axis: Axis): boolean {
    const steps = Math.ceil(Math.abs(distance));
    if (steps === 0) return true;
    const step = distance / steps;

    for (let i = 0; i < steps; i++) {
      const nx = axis === 'x' ? body.x + step : body.x;
      const ny = axis === 'y' ? body.y + step : body.y;
      if (freeAt(body, nx, ny)) {
        body.x = nx;
        body.y = ny;
      } else if (!nudgeAroundCorner(body, nx, ny, axis)) {
        return false;
      }
    }
    return true;
  }

  /** If a small sideways shift opens the way, take one pixel of that shift. */
  function nudgeAroundCorner(body: Body, nx: number, ny: number, axis: Axis): boolean {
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

  function moveBody(body: Body, dx: number, dy: number): boolean {
    const movedX = dx === 0 || moveAxis(body, dx, 'x');
    const movedY = dy === 0 || moveAxis(body, dy, 'y');
    return movedX && movedY;
  }

  return {
    isBlocked,
    moveBody,
    setLocked(mask) {
      if (mask.length !== locked.length) throw new Error('Lock mask has the wrong size.');
      locked = mask;
    },
    rects,
    blocked,
    get locked() {
      return locked;
    },
    cols,
  };
}

/** Tile range [c0, r0, c1, r1] covered by a box. */
function cellRange(x: number, y: number, w: number, h: number): [number, number, number, number] {
  return [
    Math.floor(x / TILE),
    Math.floor(y / TILE),
    Math.floor((x + w - 0.001) / TILE),
    Math.floor((y + h - 0.001) / TILE),
  ];
}

function overlaps(x: number, y: number, w: number, h: number, o: Rect): boolean {
  return x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + h > o.y;
}

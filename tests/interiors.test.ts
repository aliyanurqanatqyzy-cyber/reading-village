import { describe, expect, it } from 'vitest';
import { createCollisionWorld } from '../src/game/collision.js';
import { TILE } from '../src/game/constants.js';
import { SHOP_ITEMS } from '../src/content/shop.js';
import {
  EXIT_MAT,
  ROOMS,
  ROOM_COLS,
  ROOM_ROWS,
  ROOM_SPAWN,
  roomBlocked,
  useSpot,
} from '../src/game/interiors.js';

const BOX = { halfW: 5, height: 5 };

const ALL_DECOR = new Set(SHOP_ITEMS.filter((i) => i.category === 'decor').map((i) => i.id));
const cases = Object.values(ROOMS).flatMap((room) => [
  { room, owned: new Set<string>(), label: `${room.id}, nothing bought` },
  { room, owned: ALL_DECOR, label: `${room.id}, all decorations bought` },
]);

describe.each(cases)('room: $label', ({ room, owned }) => {
  const world = createCollisionWorld({
    cols: ROOM_COLS,
    rows: ROOM_ROWS,
    blocked: roomBlocked(room, owned),
    rects: [],
  });
  const free = (x: number, y: number) =>
    !world.isBlocked(x - BOX.halfW, y - BOX.height, BOX.halfW * 2, BOX.height);

  // Flood fill in 2 px steps from the spawn point
  const step = 2;
  const seen = new Set<string>();
  const queue: Array<[number, number]> = [[ROOM_SPAWN.x, ROOM_SPAWN.y]];
  while (queue.length) {
    const [x, y] = queue.pop()!;
    const key = `${x},${y}`;
    if (seen.has(key) || !free(x, y)) continue;
    seen.add(key);
    queue.push([x + step, y], [x - step, y], [x, y + step], [x, y - step]);
  }
  const near = (px: number, py: number, radius: number) =>
    [...seen].some((key) => {
      const [x, y] = key.split(',').map(Number) as [number, number];
      return Math.hypot(x - px, y - py) <= radius;
    });

  it('starts on free floor, outside the exit mat', () => {
    expect(free(ROOM_SPAWN.x, ROOM_SPAWN.y)).toBe(true);
    expect(ROOM_SPAWN.y).toBeLessThan(EXIT_MAT.y);
  });

  it('can reach the exit mat', () => {
    expect(near(EXIT_MAT.x + EXIT_MAT.w / 2, EXIT_MAT.y + 4, 4)).toBe(true);
  });

  it('can reach every piece of furniture that does something', () => {
    const usable = room.furniture.filter((f) => f.use);
    expect(usable.length).toBeGreaterThan(0);
    for (const item of usable) {
      const spot = useSpot(item);
      expect(near(spot.x, spot.y, Math.max(16, (item.w * TILE) / 2)), item.kind).toBe(true);
    }
  });

  it('keeps all furniture inside the room', () => {
    for (const item of room.furniture) {
      expect(item.col).toBeGreaterThanOrEqual(1);
      expect(item.col + item.w).toBeLessThanOrEqual(ROOM_COLS - 1);
      expect(item.row + item.h).toBeLessThanOrEqual(ROOM_ROWS - 1);
    }
  });
});

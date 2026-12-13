import { describe, expect, it } from 'vitest';
import { createVillageMap, BUILDINGS } from '../src/game/map.js';
import { createCollisionWorld } from '../src/game/collision.js';
import { TILE } from '../src/game/constants.js';
import type { CollisionWorld } from '../src/game/collision.js';
import type { Point } from '../src/game/types.js';
import { SEASONS } from '../src/game/season.js';

const PLAYER_BOX = { halfW: 5, height: 5 };

/**
 * Flood fill over half-tile steps from the spawn point, using the real collision world.
 * Returns a function that says whether a world position was reached.
 */
function reachableFrom(world: CollisionWorld, start: Point): (x: number, y: number) => boolean {
  const step = TILE / 2;
  const seen = new Set<string>();
  const key = (x: number, y: number) => `${x},${y}`;
  const queue: Array<[number, number]> = [
    [Math.round(start.x / step) * step, Math.round(start.y / step) * step],
  ];
  const free = (x: number, y: number) =>
    !world.isBlocked(
      x - PLAYER_BOX.halfW,
      y - PLAYER_BOX.height,
      PLAYER_BOX.halfW * 2,
      PLAYER_BOX.height,
    );

  while (queue.length) {
    const next = queue.pop();
    if (!next) break;
    const [x, y] = next;
    if (seen.has(key(x, y)) || !free(x, y)) continue;
    seen.add(key(x, y));
    queue.push([x + step, y], [x - step, y], [x, y + step], [x, y - step]);
  }
  return (x: number, y: number) =>
    seen.has(key(Math.round(x / step) * step, Math.round(y / step) * step));
}

describe.each(SEASONS)('village map (%s)', (season) => {
  const map = createVillageMap({ season });
  const world = createCollisionWorld(map);

  it('has all six buildings', () => {
    expect(map.buildings.map((b) => b.id)).toEqual(BUILDINGS.map((b) => b.id));
  });

  it('places the player on free ground', () => {
    const { x, y } = map.spawn;
    expect(world.isBlocked(x - 5, y - 5, 10, 5)).toBe(false);
  });

  it('lets the player walk from the spawn to every door', () => {
    const reached = reachableFrom(world, map.spawn);
    for (const building of map.buildings) {
      // the tile right in front of the door
      expect(reached(building.door.x, building.door.y + TILE / 2), building.id).toBe(true);
    }
  });

  it('has exactly 24 lamp posts', () => {
    expect(map.props.filter((p) => p.kind === 'lamp')).toHaveLength(24);
  });
});

describe('collision world', () => {
  const map = createVillageMap({ season: 'summer' });
  const world = createCollisionWorld(map);

  it('stops a body at a building wall', () => {
    const cabin = map.buildings.find((b) => b.id === 'cabin')!;
    const body = { x: cabin.door.x, y: cabin.door.y + 12, ...PLAYER_BOX };
    world.moveBody(body, 0, -40);
    expect(body.y - PLAYER_BOX.height).toBeGreaterThanOrEqual(cabin.door.y);
  });

  it('slides along a wall when moving diagonally', () => {
    const cabin = map.buildings.find((b) => b.id === 'cabin')!;
    const body = { x: cabin.door.x, y: cabin.door.y + PLAYER_BOX.height, ...PLAYER_BOX };
    const startX = body.x;
    world.moveBody(body, 6, -6);
    expect(body.x).toBeGreaterThan(startX);
  });

  it('treats the world edge as a wall', () => {
    expect(world.isBlocked(-1, 100, 4, 4)).toBe(true);
  });
});

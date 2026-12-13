import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  ZONES,
  computeLockMask,
  createVillageMap,
  isBarrierOpen,
  type VillageMap,
} from '../src/game/map.js';
import { createCollisionWorld, type CollisionWorld } from '../src/game/collision.js';
import { TILE } from '../src/game/constants.js';
import { SEASONS } from '../src/game/season.js';
import type { Point } from '../src/game/types.js';

const PLAYER_BOX = { halfW: 5, height: 5 };

function worldAt(map: VillageMap, level: number): CollisionWorld {
  const world = createCollisionWorld(map);
  world.setLocked(computeLockMask(map, level));
  return world;
}

/**
 * Flood fill over half-tile steps from a start point, using the real collision world.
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

/** The spot right in front of a door. */
const doorstep = (door: Point): [number, number] => [door.x, door.y + TILE / 2];

describe.each(SEASONS)('world map in %s', (season) => {
  const map = createVillageMap({ season });

  it('has all six buildings', () => {
    expect(map.buildings.map((b) => b.id)).toEqual(BUILDINGS.map((b) => b.id));
  });

  it('places the player on free ground in the village', () => {
    const world = worldAt(map, 1);
    const { x, y } = map.spawn;
    expect(world.isBlocked(x - 5, y - 5, 10, 5)).toBe(false);
    expect(map.zoneAt(Math.floor(x / TILE), Math.floor(y / TILE)).id).toBe('village');
  });

  it('at level 1 reaches every village door, and nothing outside the hedge', () => {
    const reached = reachableFrom(worldAt(map, 1), map.spawn);
    for (const building of map.buildings) {
      expect(reached(...doorstep(building.door)), building.id).toBe(building.zone === 'village');
    }
  });

  it('at level 8 reaches every door in the world', () => {
    const reached = reachableFrom(worldAt(map, 8), map.spawn);
    for (const building of map.buildings) {
      expect(reached(...doorstep(building.door)), building.id).toBe(true);
    }
  });

  it('at level 8 walks through every barrier', () => {
    const reached = reachableFrom(worldAt(map, 8), map.spawn);
    for (const barrier of map.barriers) {
      const x = (barrier.col + barrier.w / 2) * TILE;
      const y = (barrier.row + barrier.h / 2) * TILE + 4;
      expect(reached(x, y), barrier.id).toBe(true);
    }
  });

  it('can reach the fountain, the lookout and the chest at level 8, but not at level 1', () => {
    const late = reachableFrom(worldAt(map, 8), map.spawn);
    const early = reachableFrom(worldAt(map, 1), map.spawn);
    for (const [name, spot] of Object.entries(map.spots)) {
      expect(late(spot.x, spot.y), name).toBe(true);
      expect(early(spot.x, spot.y), name).toBe(false);
    }
  });

  it('can reach every hidden bookmark at level 8', async () => {
    const { BOOKMARKS } = await import('../src/content/bookmarks.js');
    const reached = reachableFrom(worldAt(map, 8), map.spawn);
    for (const b of BOOKMARKS)
      expect(reached(b.col * TILE + 8, b.row * TILE + 12), b.id).toBe(true);
  });

  it('has exactly 24 lamp posts, 8 of them in the village square', () => {
    const lamps = map.props.filter((p) => p.kind === 'lamp');
    expect(lamps).toHaveLength(24);
    const inVillage = lamps.filter(
      (l) => map.zoneAt(Math.floor(l.x / TILE), Math.floor(l.y / TILE)).id === 'village',
    );
    expect(inVillage).toHaveLength(8);
  });
});

describe('levels and barriers', () => {
  const map = createVillageMap({ season: 'summer' });

  it('opens each barrier exactly at the level of the zone it leads to', () => {
    for (const barrier of map.barriers) {
      const zone = ZONES.find((z) => z.id === barrier.leadsTo)!;
      expect(isBarrierOpen(barrier, zone.level - 1), barrier.id).toBe(false);
      expect(isBarrierOpen(barrier, zone.level), barrier.id).toBe(true);
    }
  });

  it('locks fewer tiles as the level goes up, and nothing at level 8', () => {
    const lockedAt = (level: number) => computeLockMask(map, level).reduce((sum, v) => sum + v, 0);
    let previous = Infinity;
    for (let level = 1; level <= 8; level++) {
      const count = lockedAt(level);
      expect(count).toBeLessThan(previous);
      previous = count;
    }
    expect(lockedAt(8)).toBe(0);
  });

  it('gives every zone above level 1 a sign', () => {
    const signed = new Set(map.signs.map((s) => s.leadsTo));
    for (const zone of ZONES.filter((z) => z.level > 1))
      expect(signed.has(zone.id), zone.id).toBe(true);
  });
});

describe('collision world', () => {
  const map = createVillageMap({ season: 'summer' });
  const world = worldAt(map, 8);
  const cabin = map.buildings.find((b) => b.id === 'cabin')!;

  it('stops a body at a building wall', () => {
    const body = { x: cabin.door.x, y: cabin.door.y + 12, ...PLAYER_BOX };
    world.moveBody(body, 0, -40);
    expect(body.y - PLAYER_BOX.height).toBeGreaterThanOrEqual(cabin.door.y);
  });

  it('slides along a wall when moving diagonally', () => {
    const body = { x: cabin.door.x, y: cabin.door.y + PLAYER_BOX.height, ...PLAYER_BOX };
    const startX = body.x;
    world.moveBody(body, 6, -6);
    expect(body.x).toBeGreaterThan(startX);
  });

  it('treats the world edge as a wall', () => {
    expect(world.isBlocked(-1, 100, 4, 4)).toBe(true);
  });

  it('rejects a lock mask of the wrong size', () => {
    expect(() => world.setLocked(new Uint8Array(3))).toThrow(/wrong size/);
  });
});

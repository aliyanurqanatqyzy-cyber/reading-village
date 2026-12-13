import type { Body, Direction, Point } from './types.js';
import type { CollisionWorld } from './collision.js';

const WALK_SPEED = 72; // world pixels per second
const RUN_SPEED = 128;
const FRAMES_PER_SECOND = 8;

export interface Player extends Body {
  direction: Direction;
  moving: boolean;
  running: boolean;
  animTime: number;
  /** Walk frame 0-3. Frames 0 and 2 are standing, 1 and 3 are steps. */
  frame: number;
}

/** `x/y` is the centre of the feet, which is also what we sort by for depth. */
export function createPlayer(x: number, y: number): Player {
  return {
    x,
    y,
    halfW: 5,
    height: 5,
    direction: 'down',
    moving: false,
    running: false,
    animTime: 0,
    frame: 0,
  };
}

export function updatePlayer(
  player: Player,
  dt: number,
  move: Readonly<Point>,
  running: boolean,
  world: Pick<CollisionWorld, 'moveBody'>,
): void {
  const length = Math.hypot(move.x, move.y);
  player.moving = length > 0;
  player.running = running && player.moving;

  if (!player.moving) {
    player.animTime = 0;
    player.frame = 0;
    return;
  }

  // Normalise so diagonal movement is not faster than straight movement
  const speed = player.running ? RUN_SPEED : WALK_SPEED;
  world.moveBody(player, (move.x / length) * speed * dt, (move.y / length) * speed * dt);

  player.direction = facing(move, player.direction);
  player.animTime += dt * (player.running ? 1.6 : 1);
  player.frame = Math.floor(player.animTime * FRAMES_PER_SECOND) % 4;
}

/** Picks a facing direction; horizontal wins on diagonals, the old one is kept otherwise. */
function facing(move: Readonly<Point>, current: Direction): Direction {
  if (move.x !== 0) return move.x > 0 ? 'right' : 'left';
  if (move.y !== 0) return move.y > 0 ? 'down' : 'up';
  return current;
}

const WALK_SPEED = 72; // world pixels per second
const RUN_SPEED = 128;
const FRAMES_PER_SECOND = 8;

/**
 * The player. `x/y` is the centre of the feet, which is also what we sort by for depth.
 * `halfW/height` describe the small collision box around the feet.
 */
export function createPlayer(x, y) {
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

/**
 * @param {ReturnType<typeof createPlayer>} player
 * @param {number} dt
 * @param {{x:number,y:number}} move direction from input
 * @param {boolean} running
 * @param {{ moveBody: Function }} world
 */
export function updatePlayer(player, dt, move, running, world) {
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
  const dx = (move.x / length) * speed * dt;
  const dy = (move.y / length) * speed * dt;
  world.moveBody(player, dx, dy);

  player.direction = facing(move, player.direction);
  player.animTime += dt * (player.running ? 1.6 : 1);
  player.frame = Math.floor(player.animTime * FRAMES_PER_SECOND) % 4;
}

/** Picks a facing direction; horizontal wins on diagonals, the old one is kept otherwise. */
function facing(move, current) {
  if (move.x !== 0) return move.x > 0 ? 'right' : 'left';
  if (move.y !== 0) return move.y > 0 ? 'down' : 'up';
  return current;
}

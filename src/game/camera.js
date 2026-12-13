/** How quickly the camera catches up with its target. Higher = snappier. */
const FOLLOW_SPEED = 7;

export function createCamera() {
  return { x: 0, y: 0, ready: false };
}

/**
 * Smoothly moves the camera so the target stays centred, without showing outside the world.
 * @param {{x:number,y:number,ready:boolean}} camera
 * @param {{x:number,y:number}} target
 * @param {number} dt seconds since last frame
 * @param {{worldW:number,worldH:number,viewW:number,viewH:number}} bounds
 */
export function updateCamera(camera, target, dt, { worldW, worldH, viewW, viewH }) {
  // Aim slightly above the feet so the character is visually centred
  const goalX = clamp(target.x - viewW / 2, worldW - viewW);
  const goalY = clamp(target.y - 10 - viewH / 2, worldH - viewH);

  if (!camera.ready) {
    camera.x = goalX;
    camera.y = goalY;
    camera.ready = true;
    return;
  }

  // Frame-rate independent smoothing: the same feel at 60 Hz and 120 Hz
  const t = 1 - Math.exp(-FOLLOW_SPEED * dt);
  camera.x += (goalX - camera.x) * t;
  camera.y += (goalY - camera.y) * t;
}

/** Keeps value in [0, max]; if the view is bigger than the world, centres it instead. */
function clamp(value, max) {
  if (max <= 0) return max / 2;
  return Math.min(Math.max(value, 0), max);
}

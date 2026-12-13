import type { Point } from './types.js';

/** How quickly the camera catches up with its target. Higher = snappier. */
const FOLLOW_SPEED = 7;

export interface Camera extends Point {
  ready: boolean;
}

export interface CameraBounds {
  worldW: number;
  worldH: number;
  viewW: number;
  viewH: number;
}

export function createCamera(): Camera {
  return { x: 0, y: 0, ready: false };
}

/** Smoothly moves the camera so the target stays centred, without showing outside the world. */
export function updateCamera(
  camera: Camera,
  target: Point,
  dt: number,
  bounds: CameraBounds,
): void {
  const { worldW, worldH, viewW, viewH } = bounds;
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
function clamp(value: number, max: number): number {
  if (max <= 0) return max / 2;
  return Math.min(Math.max(value, 0), max);
}

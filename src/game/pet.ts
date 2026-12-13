import { makeCanvas, oval, rect, sprite } from './sprites.js';
import type { Direction, Point, Sprite } from './types.js';

/** How many recorded steps behind the player the fox walks. */
const FOLLOW_GAP = 16;
const TRAIL_LENGTH = 48;
/** Closer than this, the fox stops instead of bumping into the player. */
const PERSONAL_SPACE = 14;

export type PetFrames = Record<Direction, [Sprite, Sprite]>;

export interface Pet extends Point {
  direction: Direction;
  frame: number;
  time: number;
}

/**
 * Remembers where the player has been, so the pet can walk the same way,
 * around corners instead of through walls.
 */
export interface Trail {
  push(p: Point): void;
  /** A point `stepsBack` steps behind the newest one. */
  behind(stepsBack: number): Point | null;
  reset(p: Point): void;
}

export function createTrail(): Trail {
  const points: Point[] = [];
  return {
    push(p) {
      const last = points[points.length - 1];
      if (last && Math.hypot(last.x - p.x, last.y - p.y) < 2) return; // only real steps
      points.push({ x: p.x, y: p.y });
      if (points.length > TRAIL_LENGTH) points.shift();
    },
    behind(stepsBack) {
      if (!points.length) return null;
      return points[Math.max(0, points.length - 1 - stepsBack)] ?? null;
    },
    reset(p) {
      points.length = 0;
      points.push({ x: p.x, y: p.y });
    },
  };
}

export function createPet(near: Point): Pet {
  return { x: near.x - 12, y: near.y + 2, direction: 'down', frame: 0, time: 0 };
}

export function updatePet(pet: Pet, dt: number, player: Point, trail: Trail): void {
  pet.time += dt;
  const target = trail.behind(FOLLOW_GAP);
  const toPlayer = Math.hypot(player.x - pet.x, player.y - pet.y);
  if (!target || toPlayer < PERSONAL_SPACE) {
    pet.frame = 0;
    return;
  }
  const dx = target.x - pet.x;
  const dy = target.y - pet.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 1) {
    pet.frame = 0;
    return;
  }
  // Catch up faster when far behind, so the fox never gets lost
  const speed = Math.min(220, 60 + distance * 3);
  const step = Math.min(distance, speed * dt);
  pet.x += (dx / distance) * step;
  pet.y += (dy / distance) * step;
  pet.direction =
    Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  pet.frame = Math.floor(pet.time * 8) % 2;
}

// ---------------------------------------------------------------------------
// Art: a small fox called Biscuit
// ---------------------------------------------------------------------------

const FUR = '#FF8A3D';
const FUR_DARK = '#D9621E';
const CREAM = '#FFF1DC';
const DARK = '#3A2A22';

export function buildPetFrames(accessory: string | null): PetFrames {
  const make = (dir: 'down' | 'up' | 'right', frame: number) => {
    const { canvas, ctx } = makeCanvas(16, 16);
    drawFox(ctx, dir, frame);
    if (accessory) drawAccessory(ctx, dir, accessory);
    return sprite(canvas, 8, 15);
  };
  const mirror = (s: Sprite) => {
    const { canvas, ctx } = makeCanvas(16, 16);
    ctx.translate(16, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(s.canvas, 0, 0);
    return sprite(canvas, 8, 15);
  };
  const right: [Sprite, Sprite] = [make('right', 0), make('right', 1)];
  return {
    down: [make('down', 0), make('down', 1)],
    up: [make('up', 0), make('up', 1)],
    right,
    left: [mirror(right[0]), mirror(right[1])],
  };
}

function drawFox(ctx: CanvasRenderingContext2D, dir: 'down' | 'up' | 'right', frame: number): void {
  oval(ctx, 'rgba(29, 43, 79, 0.25)', 8, 14, 5, 1);
  const step = frame === 1;
  if (dir === 'right') {
    rect(ctx, FUR, 2, 6, 3, 3); // tail
    rect(ctx, CREAM, 1, 5, 2, 2);
    rect(ctx, FUR, 4, 8, 7, 4); // body
    rect(ctx, FUR_DARK, 4, 11, 7, 1);
    rect(ctx, DARK, step ? 5 : 4, 12, 1, 2); // legs
    rect(ctx, DARK, step ? 9 : 10, 12, 1, 2);
    rect(ctx, FUR, 9, 4, 5, 5); // head
    rect(ctx, FUR, 9, 2, 2, 2); // ears
    rect(ctx, FUR, 12, 2, 2, 2);
    rect(ctx, CREAM, 12, 7, 3, 2); // muzzle
    rect(ctx, DARK, 14, 7, 1, 1); // nose
    rect(ctx, DARK, 12, 5, 1, 1); // eye
    return;
  }
  rect(ctx, FUR, 4, 7, 8, 5); // body
  rect(ctx, DARK, 5, 12, 1, step ? 1 : 2);
  rect(ctx, DARK, 10, 12, 1, step ? 2 : 1);
  if (dir === 'up') {
    rect(ctx, FUR, 6, 10, 4, 4); // tail towards us
    rect(ctx, CREAM, 7, 12, 2, 2);
    rect(ctx, FUR, 4, 2, 8, 6);
    rect(ctx, FUR_DARK, 4, 2, 2, 2);
    rect(ctx, FUR_DARK, 10, 2, 2, 2);
    return;
  }
  rect(ctx, CREAM, 6, 8, 4, 3); // chest
  rect(ctx, FUR, 4, 2, 8, 6); // head
  rect(ctx, FUR, 4, 0, 2, 2); // ears
  rect(ctx, FUR, 10, 0, 2, 2);
  rect(ctx, CREAM, 6, 5, 4, 3); // muzzle
  rect(ctx, DARK, 7, 6, 2, 1); // nose
  rect(ctx, DARK, 5, 4, 1, 1); // eyes
  rect(ctx, DARK, 10, 4, 1, 1);
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  dir: 'down' | 'up' | 'right',
  id: string,
): void {
  const side = dir === 'right';
  const headX = side ? 9 : 4;
  const neckX = side ? 8 : 5;
  const neckY = side ? 8 : 8;
  switch (id) {
    case 'pet-bandana':
      rect(ctx, '#F2453D', neckX, neckY, 6, 1);
      rect(ctx, '#F2453D', neckX + 2, neckY + 1, 2, 2);
      rect(ctx, '#FFFFFF', neckX + 1, neckY, 1, 1);
      break;
    case 'pet-bow':
      rect(ctx, '#3D7BF0', neckX + 1, neckY, 2, 2);
      rect(ctx, '#3D7BF0', neckX + 4, neckY, 2, 2);
      rect(ctx, '#2A3550', neckX + 3, neckY, 1, 2);
      break;
    case 'pet-flowers':
      for (let i = 0; i < 4; i++) rect(ctx, i % 2 ? '#FFFFFF' : '#FF8FC7', headX + i * 2, 1, 2, 1);
      rect(ctx, '#2FA866', headX, 2, 7, 1);
      break;
    case 'pet-crown':
      rect(ctx, '#FFC933', headX + 1, 1, 5, 2);
      rect(ctx, '#FFC933', headX + 1, 0, 1, 1);
      rect(ctx, '#FFC933', headX + 3, 0, 1, 1);
      rect(ctx, '#FFC933', headX + 5, 0, 1, 1);
      rect(ctx, '#E84A8A', headX + 3, 1, 1, 1);
      break;
  }
}

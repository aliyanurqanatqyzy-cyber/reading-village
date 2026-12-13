/**
 * The player character, drawn from the chosen appearance.
 * 4 walk frames × 4 directions; left is a mirror of right.
 */
import type { Appearance, CharacterStyle } from '../core/types.js';
import { makeCanvas, oval, rect, shade, sprite } from './sprites.js';
import type { Direction, Sprite } from './types.js';

export type PlayerFrames = Record<Direction, Sprite[]>;

const WIDTH = 16;
const HEIGHT = 24;
/** Everything is drawn 2 px lower than before, to leave room for a bun or a pom-pom. */
const TOP = 2;

interface Colors {
  hair: string;
  hairLight: string;
  hairDark: string;
  skin: string;
  blush: string;
  coat: string;
  coatDark: string;
  scarf: string;
  scarfDark: string;
  scarfLight: string;
  pants: string;
  boots: string;
  eye: string;
  bag: string;
  bagDark: string;
}

function colorsFor(a: Appearance): Colors {
  return {
    hair: a.hair,
    hairLight: shade(a.hair, 0.25),
    hairDark: shade(a.hair, -0.25),
    skin: a.skin,
    blush: shade('#E36A7A', 0.2),
    coat: a.coat,
    coatDark: shade(a.coat, -0.25),
    scarf: a.scarf,
    scarfDark: shade(a.scarf, -0.25),
    scarfLight: shade(a.scarf, 0.4),
    pants: '#2F2B3A',
    boots: '#5A3B2E',
    eye: '#1D2B4F',
    bag: '#8A5A3B',
    bagDark: '#6B4530',
  };
}

/** Builds every walk frame for one appearance. Cheap enough to redo when the player changes it. */
export function buildPlayerFrames(appearance: Appearance): PlayerFrames {
  const colors = colorsFor(appearance);
  const frames: PlayerFrames = { down: [], up: [], left: [], right: [] };
  for (let f = 0; f < 4; f++) {
    for (const dir of ['down', 'up', 'right'] as const) {
      const { canvas, ctx } = makeCanvas(WIDTH, HEIGHT);
      drawPlayer(ctx, dir, f, colors, appearance.style);
      frames[dir].push(sprite(canvas, WIDTH / 2, HEIGHT - 1));
    }
    const { canvas, ctx } = makeCanvas(WIDTH, HEIGHT);
    ctx.translate(WIDTH, 0);
    ctx.scale(-1, 1);
    const right = frames.right[f];
    if (right) ctx.drawImage(right.canvas, 0, 0);
    frames.left.push(sprite(canvas, WIDTH / 2, HEIGHT - 1));
  }
  return frames;
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  dir: 'down' | 'up' | 'right',
  frame: number,
  c: Colors,
  style: CharacterStyle,
): void {
  const stepping = frame % 2 === 1;
  const lift = frame === 1 ? 'left' : frame === 3 ? 'right' : null;
  const bob = stepping ? 1 : 0; // the body dips slightly on each step
  /** Draws on the upper body, which bobs. */
  const r = (color: string, x: number, y: number, w = 1, h = 1) =>
    rect(ctx, color, x, y + TOP + bob, w, h);
  /** Draws on the legs, which do not bob. */
  const leg = (color: string, x: number, y: number, w: number, h: number) =>
    rect(ctx, color, x, y + TOP, w, h);

  oval(ctx, 'rgba(29, 43, 79, 0.28)', 8, HEIGHT - 2, 5, 1);

  if (dir === 'right') {
    const front = lift === 'left' ? 2 : lift === 'right' ? -1 : 0;
    leg(c.pants, 6 - front, 16, 2, 3);
    leg(c.boots, 6 - front, 19, 3, 2);
    leg(c.pants, 8 + front, 16, 2, 3);
    leg(c.boots, 8 + front, 19, 3, 2);
    r(c.bag, 3, 10, 3, 6);
    r(c.bagDark, 3, 15, 3, 1);
    r(c.coat, 5, 10, 6, 7);
    r(c.coatDark, 5, 16, 6, 1);
    r(c.coatDark, 8, 11 + (stepping ? 1 : 0), 2, 4);
    r(c.skin, 8, 15 + (stepping ? 1 : 0), 2, 1);
    r(c.scarf, 5, 9, 7, 2);
    r(c.scarfDark, 4, 10, 2, 3);
    r(c.skin, 6, 3, 6, 6);
    r(c.eye, 10, 5, 1, 2);
    r(c.blush, 10, 7, 1, 1);
    drawHairSide(r, c, style);
    return;
  }

  const leftLeg = lift === 'left' ? 2 : 3;
  const rightLeg = lift === 'right' ? 2 : 3;
  leg(c.pants, 5, 16, 2, leftLeg);
  leg(c.boots, 5, 16 + leftLeg, 2, 2);
  leg(c.pants, 9, 16, 2, rightLeg);
  leg(c.boots, 9, 16 + rightLeg, 2, 2);

  const leftArm = lift === 'right' ? 1 : 0;
  const rightArm = lift === 'left' ? 1 : 0;
  r(c.coatDark, 3, 10 + leftArm, 2, 5);
  r(c.skin, 3, 15 + leftArm, 2, 1);
  r(c.coatDark, 11, 10 + rightArm, 2, 5);
  r(c.skin, 11, 15 + rightArm, 2, 1);
  r(c.coat, 4, 10, 8, 7);
  r(c.coatDark, 4, 16, 8, 1);

  if (dir === 'up') {
    r(c.bag, 5, 10, 6, 6);
    r(c.bagDark, 5, 15, 6, 1);
    r(c.bagDark, 7, 12, 2, 1);
    r(c.scarf, 4, 9, 8, 2);
    r(c.scarfDark, 9, 11, 2, 3);
    drawHairBack(r, c, style);
    return;
  }

  // Facing down
  r(c.coatDark, 8, 11, 1, 5); // coat opening
  r(c.scarf, 4, 9, 8, 2);
  r(c.scarfDark, 9, 11, 2, 3);
  r(c.skin, 4, 3, 8, 6);
  r(c.eye, 6, 5, 1, 2);
  r(c.eye, 9, 5, 1, 2);
  r(c.blush, 5, 7, 1, 1);
  r(c.blush, 10, 7, 1, 1);
  drawHairFront(r, c, style);
}

type Paint = (color: string, x: number, y: number, w?: number, h?: number) => void;

function drawHairFront(r: Paint, c: Colors, style: CharacterStyle): void {
  switch (style) {
    case 'short':
      r(c.hair, 4, 1, 8, 3);
      r(c.hair, 3, 3, 2, 4);
      r(c.hair, 11, 3, 2, 4);
      r(c.hair, 5, 4, 3, 1); // fringe
      r(c.hairLight, 6, 1, 4, 1);
      break;
    case 'braid':
      r(c.hair, 4, 1, 8, 3);
      r(c.hair, 3, 3, 2, 5);
      r(c.hair, 11, 3, 2, 3);
      r(c.hairLight, 6, 1, 4, 1);
      // braid over the right shoulder, drawn as alternating links
      for (let y = 6; y <= 14; y += 2) {
        r(c.hair, 11, y, 2, 1);
        r(c.hairDark, 12, y + 1, 1, 1);
      }
      r(c.scarfLight, 11, 15, 2, 1); // hair tie
      break;
    case 'curls':
      r(c.hair, 6, -1, 4, 2); // bun
      r(c.hairLight, 7, -1, 1, 1);
      r(c.hair, 3, 1, 10, 3);
      r(c.hair, 2, 3, 2, 4);
      r(c.hair, 12, 3, 2, 4);
      for (const x of [3, 5, 7, 9, 11]) r(c.hairLight, x, 1); // curly texture
      r(c.hairDark, 4, 4);
      r(c.hairDark, 11, 4);
      break;
    case 'beanie':
      r(c.hair, 3, 4, 2, 3);
      r(c.hair, 11, 4, 2, 3);
      r(c.scarf, 4, 0, 8, 3); // hat
      r(c.scarfLight, 3, 3, 10, 1); // brim
      r(c.scarfDark, 5, 1, 1, 2);
      r(c.scarfDark, 8, 1, 1, 2);
      r('#FFFFFF', 7, -2, 2, 2); // pom-pom
      break;
  }
}

function drawHairBack(r: Paint, c: Colors, style: CharacterStyle): void {
  switch (style) {
    case 'short':
      r(c.hair, 4, 1, 8, 8);
      r(c.hairLight, 6, 2, 4, 1);
      r(c.hair, 3, 4, 1, 3);
      r(c.hair, 12, 4, 1, 3);
      break;
    case 'braid':
      r(c.hair, 4, 1, 8, 8);
      r(c.hairLight, 6, 2, 4, 1);
      for (let y = 9; y <= 15; y += 2) {
        r(c.hair, 7, y, 2, 1);
        r(c.hairDark, 8, y + 1, 1, 1);
      }
      r(c.scarfLight, 7, 16, 2, 1);
      break;
    case 'curls':
      r(c.hair, 6, -1, 4, 2);
      r(c.hair, 3, 1, 10, 8);
      for (const [x, y] of [
        [4, 2],
        [8, 3],
        [5, 6],
        [10, 5],
        [7, 8],
      ] as const)
        r(c.hairLight, x, y);
      break;
    case 'beanie':
      r(c.hair, 4, 4, 8, 5);
      r(c.scarf, 4, 0, 8, 3);
      r(c.scarfLight, 3, 3, 10, 1);
      r('#FFFFFF', 7, -2, 2, 2);
      break;
  }
}

function drawHairSide(r: Paint, c: Colors, style: CharacterStyle): void {
  switch (style) {
    case 'short':
      r(c.hair, 5, 1, 7, 3);
      r(c.hair, 5, 3, 3, 4);
      r(c.hairLight, 7, 1, 3, 1);
      break;
    case 'braid':
      r(c.hair, 5, 1, 7, 3);
      r(c.hair, 5, 3, 3, 4);
      r(c.hairLight, 7, 1, 3, 1);
      for (let y = 7; y <= 13; y += 2) {
        r(c.hair, 4, y, 2, 1);
        r(c.hairDark, 4, y + 1, 1, 1);
      }
      r(c.scarfLight, 4, 14, 2, 1);
      break;
    case 'curls':
      r(c.hair, 5, -1, 4, 2);
      r(c.hair, 4, 1, 8, 3);
      r(c.hair, 4, 3, 4, 5);
      for (const [x, y] of [
        [5, 1],
        [9, 1],
        [5, 5],
      ] as const)
        r(c.hairLight, x, y);
      break;
    case 'beanie':
      r(c.hair, 5, 3, 3, 4);
      r(c.scarf, 5, 0, 7, 3);
      r(c.scarfLight, 4, 3, 9, 1);
      r('#FFFFFF', 7, -2, 2, 2);
      break;
  }
}

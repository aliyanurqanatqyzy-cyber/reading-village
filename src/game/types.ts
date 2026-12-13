/** Shared types for the game engine. */
import type { Point } from '../core/types.js';

export type { Point };

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type Direction = 'down' | 'up' | 'left' | 'right';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Something that moves and collides. `x/y` is the centre of its feet. */
export interface Body extends Point {
  halfW: number;
  height: number;
}

/** A pre-drawn image plus the point where it "stands" (usually bottom centre). */
export interface Sprite {
  canvas: HTMLCanvasElement;
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
}

/** A prop with a fixed position, ready for the renderer. */
export interface PlacedSprite {
  sprite: Sprite;
  left: number;
  top: number;
  sortY: number;
}

/** Anything the renderer draws in depth order. */
export type Drawable = PlacedSprite | { sortY: number; draw(ctx: CanvasRenderingContext2D): void };

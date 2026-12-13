import { makeCanvas, rect, sprite } from './sprites.js';
import type { Sprite } from './types.js';

export type EmoteKind = 'wave' | 'heart' | 'book' | 'sleepy';

export const EMOTES: ReadonlyArray<{ kind: EmoteKind; name: string }> = [
  { kind: 'wave', name: 'Wave' },
  { kind: 'heart', name: 'Heart' },
  { kind: 'book', name: 'Book' },
  { kind: 'sleepy', name: 'Sleepy' },
];

/** Speech-bubble icons shown above the player for a moment. */
export function buildEmoteSprites(): Record<EmoteKind, Sprite> {
  const bubble = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const { canvas, ctx } = makeCanvas(15, 15);
    rect(ctx, '#1D2B4F', 1, 0, 13, 12);
    rect(ctx, '#1D2B4F', 0, 1, 15, 10);
    rect(ctx, '#FFFFFF', 1, 1, 13, 10);
    rect(ctx, '#1D2B4F', 6, 12, 3, 1);
    rect(ctx, '#1D2B4F', 7, 13, 1, 1);
    draw(ctx);
    return sprite(canvas, 7, 14);
  };
  return {
    wave: bubble((ctx) => {
      rect(ctx, '#EBC29B', 5, 4, 5, 5); // palm
      for (let i = 0; i < 4; i++) rect(ctx, '#EBC29B', 5 + i, 2 + (i % 2), 1, 2); // fingers
      rect(ctx, '#EBC29B', 10, 5, 2, 1); // thumb
      rect(ctx, '#B9C3D3', 3, 3, 1, 2); // motion lines
      rect(ctx, '#B9C3D3', 12, 3, 1, 2);
    }),
    heart: bubble((ctx) => {
      rect(ctx, '#FF4D6D', 3, 3, 3, 3);
      rect(ctx, '#FF4D6D', 9, 3, 3, 3);
      rect(ctx, '#FF4D6D', 3, 5, 9, 2);
      rect(ctx, '#FF4D6D', 4, 7, 7, 1);
      rect(ctx, '#FF4D6D', 6, 8, 3, 1);
      rect(ctx, '#FFC6D3', 4, 3, 1, 1);
    }),
    book: bubble((ctx) => {
      rect(ctx, '#3D7BF0', 3, 3, 4, 6);
      rect(ctx, '#18B892', 8, 3, 4, 6);
      rect(ctx, '#1D2B4F', 7, 3, 1, 6);
      rect(ctx, '#FFFFFF', 4, 5, 2, 1);
      rect(ctx, '#FFFFFF', 9, 5, 2, 1);
    }),
    sleepy: bubble((ctx) => {
      const z = (x: number, y: number) => {
        rect(ctx, '#6C5CE7', x, y, 3, 1);
        rect(ctx, '#6C5CE7', x + 1, y + 1, 1, 1);
        rect(ctx, '#6C5CE7', x, y + 2, 3, 1);
      };
      z(3, 6);
      z(7, 4);
      z(10, 2);
    }),
  };
}

/** A golden bookmark lying on the ground, hidden somewhere in the village. */
export function buildBookmarkSprite(): Sprite {
  const { canvas, ctx } = makeCanvas(8, 12);
  rect(ctx, 'rgba(29, 43, 79, 0.25)', 1, 10, 6, 1);
  rect(ctx, '#E8961C', 2, 0, 4, 10);
  rect(ctx, '#FFC933', 2, 0, 3, 9);
  rect(ctx, '#FFC933', 2, 9, 1, 1); // notched end
  rect(ctx, '#FFC933', 4, 9, 1, 1);
  rect(ctx, '#FFF3B0', 3, 1, 1, 6);
  return sprite(canvas, 4, 11);
}

import { TILE } from './constants.js';
import type { CollisionWorld } from './collision.js';
import type { Camera } from './camera.js';
import type { Body, Drawable, PlacedSprite } from './types.js';

export interface View {
  /** Whole-number zoom of the pixel art (2-5). */
  zoom: number;
  /** zoom × devicePixelRatio: world pixel -> canvas pixel. */
  scale: number;
  /** Visible area in world pixels. */
  width: number;
  height: number;
}

export interface Scene {
  camera: Camera;
  ground: HTMLCanvasElement;
  props: readonly PlacedSprite[];
  entities: readonly Drawable[];
  /** World-sized image drawn over the props, such as fog over locked zones. */
  overlay: HTMLCanvasElement | null;
  /** 0-1: darkens the whole screen, used when walking through a door. */
  fade?: number;
  /** Drawn above everything else, in world coordinates (weather). */
  effects: ReadonlyArray<{ draw(ctx: CanvasRenderingContext2D): void }>;
  background: string;
  debug: { world: CollisionWorld; bodies: readonly Body[] } | null;
}

export interface Renderer {
  readonly view: Readonly<View>;
  resize(): void;
  draw(scene: Scene): void;
}

interface Area {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Picks a whole-number zoom so pixel art stays crisp.
 * Aim: roughly 30 tiles across on a laptop, about 12 on a phone.
 */
export function computeZoom(cssWidth: number, cssHeight: number): number {
  const zoom = Math.min(Math.floor(cssWidth / 400), Math.floor(cssHeight / 250));
  return Math.max(2, Math.min(zoom, 5));
}

function get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D is not supported in this browser.');
  return ctx;
}

/** Draws the world onto the visible canvas. */
export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const ctx = get2dContext(canvas);
  const view: View = { zoom: 2, scale: 2, width: 0, height: 0 };
  const visible: Drawable[] = []; // reused list of things to draw this frame

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    view.zoom = computeZoom(width, height);
    view.scale = view.zoom * dpr;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    view.width = canvas.width / view.scale;
    view.height = canvas.height / view.scale;
    ctx.imageSmoothingEnabled = false; // resizing a canvas resets this
  }

  function draw({
    camera,
    ground,
    props,
    entities,
    overlay,
    effects,
    background,
    debug,
    fade = 0,
  }: Scene) {
    const s = view.scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Snap the camera to whole device pixels so nothing shimmers while moving
    ctx.setTransform(s, 0, 0, s, -Math.round(camera.x * s), -Math.round(camera.y * s));

    // 1. Ground: copy only the visible part of the big pre-drawn image
    const sx = Math.max(0, Math.floor(camera.x));
    const sy = Math.max(0, Math.floor(camera.y));
    const sw = Math.min(ground.width - sx, Math.ceil(view.width) + 2);
    const sh = Math.min(ground.height - sy, Math.ceil(view.height) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(ground, sx, sy, sw, sh, sx, sy, sw, sh);

    // 2. Tall things, sorted by their feet so nearer objects cover farther ones
    const area: Area = {
      left: camera.x - 8,
      top: camera.y - 8,
      right: camera.x + view.width + 8,
      bottom: camera.y + view.height + 8,
    };
    visible.length = 0;
    for (const prop of props) {
      if (
        prop.left < area.right &&
        prop.left + prop.sprite.width > area.left &&
        prop.top < area.bottom &&
        prop.top + prop.sprite.height > area.top
      ) {
        visible.push(prop);
      }
    }
    for (const entity of entities) visible.push(entity);
    visible.sort((a, b) => a.sortY - b.sortY);

    for (const item of visible) {
      if ('draw' in item) item.draw(ctx);
      else ctx.drawImage(item.sprite.canvas, item.left, item.top);
    }

    if (overlay && sw > 0 && sh > 0) {
      ctx.globalAlpha = 0.92;
      ctx.drawImage(overlay, sx, sy, sw, sh, sx, sy, sw, sh);
      ctx.globalAlpha = 1;
    }

    for (const effect of effects) effect.draw(ctx);

    if (debug) drawDebug(ctx, debug, area);

    if (fade > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(29, 43, 79, ${Math.min(fade, 1)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  return { resize, draw, view };
}

function drawDebug(
  ctx: CanvasRenderingContext2D,
  { world, bodies }: NonNullable<Scene['debug']>,
  area: Area,
): void {
  ctx.fillStyle = 'rgba(220, 40, 60, 0.35)';
  const c0 = Math.max(0, Math.floor(area.left / TILE));
  const r0 = Math.max(0, Math.floor(area.top / TILE));
  const rows = world.blocked.length / world.cols;
  const c1 = Math.min(Math.floor(area.right / TILE), world.cols - 1);
  const r1 = Math.min(Math.floor(area.bottom / TILE), rows - 1);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const key = r * world.cols + c;
      if (world.blocked[key] || world.locked[key]) ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    }
  }
  ctx.fillStyle = 'rgba(220, 40, 60, 0.6)';
  for (const o of world.rects) ctx.fillRect(o.x, o.y, o.w, o.h);
  ctx.fillStyle = 'rgba(40, 200, 120, 0.7)';
  for (const b of bodies) ctx.fillRect(b.x - b.halfW, b.y - b.height, b.halfW * 2, b.height);
}

import { TILE, WORLD_W, WORLD_H } from './constants.js';

/**
 * Picks a whole-number zoom so pixel art stays crisp.
 * Aim: roughly 30 tiles across on a laptop, about 12 on a phone.
 */
export function computeZoom(cssWidth, cssHeight) {
  const zoom = Math.min(Math.floor(cssWidth / 400), Math.floor(cssHeight / 250));
  return Math.max(2, Math.min(zoom, 5));
}

/**
 * Draws the world onto the visible canvas.
 * @param {HTMLCanvasElement} canvas
 */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const view = { zoom: 2, scale: 2, width: 0, height: 0 };
  const visible = []; // reused list of things to draw this frame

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

  /**
   * @param {{ camera: {x:number,y:number}, ground: HTMLCanvasElement, props: any[], entities: any[], background: string, debug?: any }} scene
   */
  function draw({ camera, ground, props, entities, background, debug }) {
    const s = view.scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Snap the camera to whole device pixels so nothing shimmers while moving
    ctx.setTransform(s, 0, 0, s, -Math.round(camera.x * s), -Math.round(camera.y * s));

    // 1. Ground: copy only the visible part of the big pre-drawn image
    const sx = Math.max(0, Math.floor(camera.x));
    const sy = Math.max(0, Math.floor(camera.y));
    const sw = Math.min(WORLD_W - sx, Math.ceil(view.width) + 2);
    const sh = Math.min(WORLD_H - sy, Math.ceil(view.height) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(ground, sx, sy, sw, sh, sx, sy, sw, sh);

    // 2. Tall things, sorted by their feet so nearer objects cover farther ones
    const left = camera.x - 8;
    const top = camera.y - 8;
    const right = camera.x + view.width + 8;
    const bottom = camera.y + view.height + 8;
    visible.length = 0;
    for (const prop of props) {
      if (
        prop.left < right &&
        prop.left + prop.sprite.width > left &&
        prop.top < bottom &&
        prop.top + prop.sprite.height > top
      ) {
        visible.push(prop);
      }
    }
    for (const entity of entities) visible.push(entity);
    visible.sort((a, b) => a.sortY - b.sortY);

    for (const item of visible) {
      if (item.draw) item.draw(ctx);
      else ctx.drawImage(item.sprite.canvas, item.left, item.top);
    }

    if (debug) drawDebug(ctx, debug, { left, top, right, bottom });
  }

  return { resize, draw, view };
}

function drawDebug(ctx, { world, bodies }, area) {
  ctx.fillStyle = 'rgba(220, 40, 60, 0.35)';
  const c0 = Math.max(0, Math.floor(area.left / TILE));
  const r0 = Math.max(0, Math.floor(area.top / TILE));
  const c1 = Math.floor(area.right / TILE);
  const r1 = Math.floor(area.bottom / TILE);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (world.blocked[r * world.cols + c]) ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    }
  }
  ctx.fillStyle = 'rgba(220, 40, 60, 0.6)';
  for (const o of world.rects) ctx.fillRect(o.x, o.y, o.w, o.h);
  ctx.fillStyle = 'rgba(40, 200, 120, 0.7)';
  for (const b of bodies) ctx.fillRect(b.x - b.halfW, b.y - b.height, b.halfW * 2, b.height);
}

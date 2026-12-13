import type { Camera } from './camera.js';
import type { Point } from './types.js';

/** A light in the world, in world pixels. */
export interface Light extends Point {
  radius: number;
  /** Warm glow added on top, 0 = none. */
  glow: number;
}

export interface Lighting {
  /** Draws darkness with holes for every light. Call after the props, in world coordinates. */
  draw(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    view: { width: number; height: number },
    lights: readonly Light[],
    beam: Beam | null,
  ): void;
}

export interface Beam extends Point {
  angle: number;
  length: number;
}

const NIGHT = 'rgba(12, 17, 48, 0.72)';

/**
 * Night lighting: a dark layer the size of the view, with soft holes cut out
 * where lamps, windows and fires are, then a warm glow on top.
 * The dark layer is drawn at world resolution, so light looks pixelated like the art.
 */
export function createLighting(): Lighting {
  const dark = document.createElement('canvas');
  const dctx = dark.getContext('2d');
  if (!dctx) throw new Error('Canvas 2D is not supported in this browser.');

  return {
    draw(ctx, camera, view, lights, beam) {
      const w = Math.ceil(view.width) + 2;
      const h = Math.ceil(view.height) + 2;
      if (dark.width !== w || dark.height !== h) {
        dark.width = w;
        dark.height = h;
      }
      const ox = Math.floor(camera.x);
      const oy = Math.floor(camera.y);

      dctx.globalCompositeOperation = 'source-over';
      dctx.clearRect(0, 0, w, h);
      dctx.fillStyle = NIGHT;
      dctx.fillRect(0, 0, w, h);

      // Cut a soft hole for each light that is on screen
      dctx.globalCompositeOperation = 'destination-out';
      for (const light of lights) {
        const x = light.x - ox;
        const y = light.y - oy;
        if (x < -light.radius || y < -light.radius || x > w + light.radius || y > h + light.radius)
          continue;
        const g = dctx.createRadialGradient(x, y, 0, x, y, light.radius);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
        g.addColorStop(0.5, 'rgba(0, 0, 0, 0.6)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        dctx.fillStyle = g;
        dctx.fillRect(x - light.radius, y - light.radius, light.radius * 2, light.radius * 2);
      }
      if (beam) {
        const bx = beam.x - ox;
        const by = beam.y - oy;
        dctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        dctx.beginPath();
        dctx.moveTo(bx, by);
        dctx.arc(bx, by, beam.length, beam.angle - 0.18, beam.angle + 0.18);
        dctx.closePath();
        dctx.fill();
      }

      ctx.drawImage(dark, ox, oy);

      // Warm glow on top, added (lighter) so it brightens what is under it
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const light of lights) {
        if (!light.glow) continue;
        const x = light.x;
        const y = light.y;
        if (x < ox - 40 || y < oy - 40 || x > ox + w + 40 || y > oy + h + 40) continue;
        const r = light.radius * 0.45;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255, 196, 92, ${0.35 * light.glow})`);
        g.addColorStop(1, 'rgba(255, 196, 92, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.restore();
    },
  };
}

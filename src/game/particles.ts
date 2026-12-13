import type { Rect, Season } from './types.js';

/**
 * Light weather effects: snow, petals, leaves, butterflies and sparkles on the water.
 * Particles live in a window around the camera and wrap around its edges,
 * so there is always the same small number of them and nothing is allocated per frame.
 */

type Kind = 'snow' | 'petal' | 'leaf' | 'fluff' | 'butterfly' | 'sparkle';

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Phase for swaying, flapping and twinkling. */
  phase: number;
  size: number;
  color: string;
}

interface Recipe {
  kind: Kind;
  /** Particles per 10 000 square world pixels of view. */
  density: number;
  colors: readonly string[];
}

const RECIPES: Readonly<Record<Season, readonly Recipe[]>> = {
  winter: [{ kind: 'snow', density: 9, colors: ['#FFFFFF', '#EAF4FF'] }],
  spring: [
    { kind: 'petal', density: 3, colors: ['#FF9FCF', '#FFD6EC', '#FFFFFF'] },
    { kind: 'butterfly', density: 0.25, colors: ['#FFD23F', '#B36BFF', '#FF8FC7'] },
    { kind: 'sparkle', density: 1, colors: ['#FFFFFF'] },
  ],
  summer: [
    { kind: 'fluff', density: 1, colors: ['#FFFFFF'] },
    { kind: 'butterfly', density: 0.3, colors: ['#FF7A1A', '#4D8BFF', '#FFFFFF'] },
    { kind: 'sparkle', density: 1.6, colors: ['#FFFFFF'] },
  ],
  autumn: [{ kind: 'leaf', density: 2.2, colors: ['#FF7A1A', '#E8402F', '#FFC233', '#E2501E'] }],
};

export interface Weather {
  update(dt: number, view: Rect): void;
  draw(ctx: CanvasRenderingContext2D): void;
}

export interface WeatherOptions {
  season: Season;
  /** When true, nothing moves (prefers-reduced-motion). */
  reducedMotion: boolean;
  /** Used to put sparkles only on water. */
  isWater: (x: number, y: number) => boolean;
  random?: () => number;
}

const NO_WEATHER: Weather = { update() {}, draw() {} };

const inside = (p: { x: number; y: number }, view: Rect) =>
  p.x >= view.x && p.x <= view.x + view.w && p.y >= view.y && p.y <= view.y + view.h;

export function createWeather({
  season,
  reducedMotion,
  isWater,
  random = Math.random,
}: WeatherOptions): Weather {
  if (reducedMotion) return NO_WEATHER;

  const particles: Particle[] = [];
  let area: Rect | null = null;

  const pickColor = (colors: readonly string[]) =>
    colors[Math.floor(random() * colors.length)] ?? '#FFFFFF';

  function spawn(p: Particle, view: Rect, anywhere: boolean) {
    p.x = view.x + random() * view.w;
    p.y = anywhere ? view.y + random() * view.h : view.y - 4;
    p.phase = random() * Math.PI * 2;
    switch (p.kind) {
      case 'snow':
        p.size = random() < 0.25 ? 2 : 1;
        p.vx = 4 + random() * 4;
        p.vy = 10 + random() * 10 + p.size * 4;
        break;
      case 'petal':
      case 'leaf':
        p.vx = 6 + random() * 8;
        p.vy = 8 + random() * 10;
        break;
      case 'fluff':
        p.vx = 6 + random() * 6;
        p.vy = -2 + random() * 4;
        if (!anywhere) p.y = view.y + random() * view.h;
        break;
      case 'butterfly':
        p.vx = (random() - 0.5) * 30;
        p.vy = (random() - 0.5) * 20;
        p.y = view.y + random() * view.h;
        break;
      case 'sparkle':
        p.vx = 0;
        p.vy = 0;
        p.phase = random(); // used as remaining life (0-1)
        // try a few spots so most sparkles land on water
        for (let tries = 0; tries < 8; tries++) {
          p.x = view.x + random() * view.w;
          p.y = view.y + random() * view.h;
          if (isWater(p.x, p.y)) break;
        }
        break;
    }
  }

  function init(view: Rect) {
    for (const recipe of RECIPES[season]) {
      const count = Math.round(((view.w * view.h) / 10_000) * recipe.density);
      for (let i = 0; i < count; i++) {
        const p: Particle = {
          kind: recipe.kind,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          phase: 0,
          size: 1,
          color: pickColor(recipe.colors),
        };
        spawn(p, view, true);
        particles.push(p);
      }
    }
  }

  /** Keeps a particle inside the view window by moving it to the opposite edge. */
  function wrap(p: Particle, view: Rect) {
    const margin = 8;
    if (p.y > view.y + view.h + margin) spawn(p, view, false);
    else if (p.y < view.y - margin * 2) p.y += view.h + margin * 2;
    if (p.x > view.x + view.w + margin) p.x -= view.w + margin * 2;
    else if (p.x < view.x - margin) p.x += view.w + margin * 2;
  }

  return {
    update(dt, view) {
      if (!area) init(view);
      area = view;
      for (const p of particles) {
        p.phase += dt;
        switch (p.kind) {
          case 'snow':
            p.x += (p.vx * 0.3 + Math.sin(p.phase * 1.5) * 6) * dt;
            p.y += p.vy * dt;
            break;
          case 'petal':
          case 'leaf':
            p.x += (p.vx + Math.sin(p.phase * 2) * 14) * dt;
            p.y += p.vy * dt;
            break;
          case 'fluff':
            p.x += p.vx * dt;
            p.y += (p.vy + Math.sin(p.phase) * 4) * dt;
            break;
          case 'butterfly':
            // wander: turn a little now and then
            if (random() < dt * 0.8) {
              p.vx = (random() - 0.5) * 34;
              p.vy = (random() - 0.5) * 22;
            }
            p.x += p.vx * dt;
            p.y += (p.vy + Math.sin(p.phase * 3) * 8) * dt;
            break;
          case 'sparkle':
            p.phase -= dt * 1.6; // counts life down
            // reborn when its life ends, or at once if the camera left it behind
            if (p.phase <= 0 || !inside(p, view)) {
              spawn(p, view, true);
              p.phase = 1;
            }
            continue;
        }
        wrap(p, view);
      }
    },

    draw(ctx) {
      for (const p of particles) {
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        ctx.fillStyle = p.color;
        switch (p.kind) {
          case 'snow':
          case 'fluff':
            ctx.fillRect(x, y, p.size, p.size);
            break;
          case 'petal':
            ctx.fillRect(x, y, 2, 1);
            break;
          case 'leaf':
            // flips between flat and edge-on, which reads as tumbling
            if (Math.sin(p.phase * 4) > 0) ctx.fillRect(x, y, 2, 2);
            else ctx.fillRect(x, y, 3, 1);
            break;
          case 'butterfly': {
            const open = Math.sin(p.phase * 18) > 0;
            if (open) {
              ctx.fillRect(x - 2, y, 2, 2);
              ctx.fillRect(x + 1, y, 2, 2);
            } else {
              ctx.fillRect(x - 1, y, 1, 2);
              ctx.fillRect(x + 1, y, 1, 2);
            }
            ctx.fillStyle = '#1D2B4F';
            ctx.fillRect(x, y, 1, 2);
            break;
          }
          case 'sparkle': {
            if (!isWater(x, y)) break;
            const big = p.phase > 0.35 && p.phase < 0.65;
            ctx.fillRect(x, y, 1, 1);
            if (big) {
              ctx.fillRect(x - 1, y, 3, 1);
              ctx.fillRect(x, y - 1, 1, 3);
            }
            break;
          }
        }
      }
    },
  };
}

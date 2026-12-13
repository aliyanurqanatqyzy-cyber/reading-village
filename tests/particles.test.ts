import { describe, expect, it, vi } from 'vitest';
import { createWeather } from '../src/game/particles.js';
import { createRng } from '../src/game/random.js';
import { SEASONS } from '../src/game/season.js';

const VIEW = { x: 0, y: 0, w: 400, h: 250 };

function fakeContext() {
  return { fillStyle: '', fillRect: vi.fn() } as unknown as CanvasRenderingContext2D & {
    fillRect: ReturnType<typeof vi.fn>;
  };
}

describe('weather', () => {
  it('draws nothing when the player prefers reduced motion', () => {
    const weather = createWeather({ season: 'winter', reducedMotion: true, isWater: () => false });
    const ctx = fakeContext();
    weather.update(0.016, VIEW);
    weather.draw(ctx);
    expect(ctx.fillRect).not.toHaveBeenCalled();
  });

  it.each(SEASONS)('keeps %s particles near the view while the camera moves', (season) => {
    const weather = createWeather({
      season,
      reducedMotion: false,
      isWater: () => true,
      random: createRng(1),
    });
    const ctx = fakeContext();
    const view = { ...VIEW };
    for (let i = 0; i < 600; i++) {
      view.x += 2; // the camera walks to the right
      weather.update(1 / 60, view);
    }
    weather.draw(ctx);
    expect(ctx.fillRect).toHaveBeenCalled();
    for (const [x, y] of ctx.fillRect.mock.calls as Array<[number, number]>) {
      expect(x).toBeGreaterThan(view.x - 20);
      expect(x).toBeLessThan(view.x + view.w + 20);
      expect(y).toBeGreaterThan(view.y - 30);
      expect(y).toBeLessThan(view.y + view.h + 20);
    }
  });
});

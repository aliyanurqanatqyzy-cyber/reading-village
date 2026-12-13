/**
 * Development page: shows all four season palettes side by side.
 * Open /preview/seasons.html while `npm run dev` is running. Not part of the build.
 */
import '@fontsource/alegreya/600.css';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/700.css';
import '../styles/tokens.css';
import './season-preview.css';

import { TILE } from '../game/constants.js';
import { T, createVillageMap } from '../game/map.js';
import { WORLD_PALETTES } from '../game/palette.js';
import { createWeather } from '../game/particles.js';
import { createRng } from '../game/random.js';
import { SEASONS } from '../game/season.js';
import type { Rect, Season } from '../game/types.js';
import { createWorldArt } from '../game/world-art.js';
import { buildPlayerFrames } from '../game/player-art.js';
import { DEFAULT_APPEARANCE } from '../content/characters.js';
import { el } from '../ui/dom.js';

/** The part of the map we show: the village square with the cabin, library and pond. */
const CROP: Rect = { x: 496, y: 400, w: 336, h: 288 };
const ZOOM = 2;

const NOTES: Record<Season, { title: string; hero: string; details: string }> = {
  spring: {
    title: 'Spring',
    hero: 'Cherry blossom pink',
    details: 'Tulip beds, blossom trees, petals and butterflies.',
  },
  summer: {
    title: 'Summer',
    hero: 'Lake turquoise',
    details: 'Sunflowers, fruit trees, beach umbrellas, sparkles on the water.',
  },
  autumn: {
    title: 'Autumn',
    hero: 'Maple orange',
    details: 'Orange, red and gold trees, pumpkins, tumbling leaves.',
  },
  winter: {
    title: 'Winter',
    hero: 'String lights',
    details: 'Snow, coloured string lights, glowing windows, a snowman.',
  },
};

function renderSeason(season: Season) {
  const palette = WORLD_PALETTES[season];
  const map = createVillageMap({ season });
  const art = createWorldArt(map, palette);
  const playerFrames = buildPlayerFrames(DEFAULT_APPEARANCE);
  const weather = createWeather({
    season,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    isWater: (x, y) => map.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) === T.WATER,
    random: createRng(season.length * 99),
  });

  const canvas = el('canvas', {
    width: CROP.w * ZOOM,
    height: CROP.h * ZOOM,
    role: 'img',
    'aria-label': `${NOTES[season].title} palette preview`,
  });
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not supported.');

  const swatches = el(
    'ul',
    { class: 'swatches', 'aria-label': 'Key colours' },
    ...[
      palette.grass,
      palette.water,
      ...palette.roundTrees.map((t) => t.leaf),
      palette.stone[0] ?? '',
      ...palette.stringLights.slice(0, 3),
    ]
      .filter(Boolean)
      .map((color) =>
        el(
          'li',
          { style: `--swatch:${color}`, title: color },
          el('span', { class: 'visually-hidden' }, color),
        ),
      ),
  );

  const note = NOTES[season];
  const card = el(
    'figure',
    { class: 'season' },
    canvas,
    el(
      'figcaption',
      {},
      el('h2', {}, note.title),
      el('p', { class: 'season__hero' }, 'Hero colour: ', el('strong', {}, note.hero)),
      el('p', {}, note.details),
      swatches,
    ),
  );

  const props = art
    .propsFor({ level: 1, litLamps: 8, finishedBooks: 0 })

    .filter(
      (p) =>
        p.left < CROP.x + CROP.w &&
        p.left + p.sprite.width > CROP.x &&
        p.top < CROP.y + CROP.h &&
        p.top + p.sprite.height > CROP.y,
    )
    .sort((a, b) => a.sortY - b.sortY);

  const draw = () => {
    ctx.setTransform(ZOOM, 0, 0, ZOOM, -CROP.x * ZOOM, -CROP.y * ZOOM);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art.ground, CROP.x, CROP.y, CROP.w, CROP.h, CROP.x, CROP.y, CROP.w, CROP.h);
    for (const p of props) ctx.drawImage(p.sprite.canvas, p.left, p.top);
    // the player, standing by the cabin
    const frame = playerFrames.down[0];
    if (frame)
      ctx.drawImage(frame.canvas, map.spawn.x - frame.anchorX, map.spawn.y - frame.anchorY);
    weather.draw(ctx);
  };

  return { card, weather, draw };
}

const grid = document.getElementById('seasons');
if (!grid) throw new Error('Missing #seasons');
const scenes = SEASONS.map(renderSeason);
// Order on the page: spring, summer, autumn, winter
for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
  const scene = scenes[SEASONS.indexOf(season)];
  if (scene) grid.append(scene.card);
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  for (const scene of scenes) {
    scene.weather.update(dt, CROP);
    scene.draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

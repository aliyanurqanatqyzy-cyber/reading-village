/**
 * Development page: the whole world at 1:1, for checking the layout.
 * /preview/world.html?level=3&season=autumn
 */
import { buildFog } from '../game/fog.js';
import { createVillageMap } from '../game/map.js';
import { WORLD_PALETTES } from '../game/palette.js';
import { getSeason } from '../game/season.js';
import { createWorldArt } from '../game/world-art.js';

const params = new URLSearchParams(location.search);
const season = getSeason(new Date(), params.get('season'));
const level = Number(params.get('level')) || 1;
const scale = Number(params.get('scale')) || 1;

const map = createVillageMap({ season });
const art = createWorldArt(map, WORLD_PALETTES[season]);
const canvas = document.getElementById('world');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Missing #world');
canvas.width = art.ground.width;
canvas.height = art.ground.height;
canvas.style.width = `${art.ground.width * scale}px`;
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Canvas 2D is not supported.');

ctx.drawImage(art.ground, 0, 0);
for (const p of art
  .propsFor({ level, litLamps: 24, finishedBooks: 25 })
  .sort((a, b) => a.sortY - b.sortY)) {
  ctx.drawImage(p.sprite.canvas, p.left, p.top);
}
const fog = buildFog(map, level, '#DCE2F4');
if (fog) {
  ctx.globalAlpha = 0.92;
  ctx.drawImage(fog, 0, 0);
}

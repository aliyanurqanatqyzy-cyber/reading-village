import { ZONES, createVillageMap, zoneById, type BuildingId } from '../game/map.js';
import { buildMinimapBase } from '../game/minimap.js';
import { WORLD_PALETTES } from '../game/palette.js';
import { TILE } from '../game/constants.js';
import type { Point, Season } from '../game/types.js';
import type { GameState } from '../core/types.js';
import { el } from './dom.js';
import { createModal } from './modal.js';

const SCALE = 4; // pixels per tile on the big map

export interface WorldMap {
  open(state: GameState, level: number, you: Point): void;
}

/** "Village map · fast travel": the whole world, numbered places and a list to travel from. */
export function createWorldMap(
  season: Season,
  onTravel: (building: BuildingId) => void,
  onOpenChange: (open: boolean) => void,
): WorldMap {
  const map = createVillageMap({ season });
  const modal = createModal({
    id: 'world-map',
    title: 'Village map · fast travel',
    accent: 'var(--building-clock-tower)',
    className: 'modal--wide',
    onOpen: () => onOpenChange(true),
    onClose: () => onOpenChange(false),
  });

  return {
    open(state, level, you) {
      const canvas = el('canvas', {
        class: 'world-map__canvas',
        width: map.cols * SCALE,
        height: map.rows * SCALE,
        role: 'img',
        'aria-label': 'Map of the village. Use the list of places to travel.',
      });
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(buildMinimapBase(map, WORLD_PALETTES[season], level, SCALE), 0, 0);
        ctx.font = '700 12px "Alegreya Sans", sans-serif';
        ctx.textAlign = 'center';
        map.buildings.forEach((b, i) => {
          const x = (b.col + b.w / 2) * SCALE;
          const y = b.row * SCALE - 6;
          ctx.fillStyle = '#1D2B4F';
          ctx.beginPath();
          ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = state.world.visited.includes(b.id) ? '#3DDC97' : '#FFFFFF';
          ctx.fillText(state.world.visited.includes(b.id) ? '✓' : String(i + 1), x, y + 4);
        });
        // "You" pin
        const px = (you.x / TILE) * SCALE;
        const py = (you.y / TILE) * SCALE;
        ctx.fillStyle = '#E84A8A';
        ctx.beginPath();
        ctx.arc(px, py - 10, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(px - 5, py - 7);
        ctx.lineTo(px + 5, py - 7);
        ctx.lineTo(px, py);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('You', px, py - 22);
      }

      const places = el(
        'ol',
        { class: 'places' },
        ...map.buildings.map((b) => {
          const zone = zoneById(b.zone);
          const open = level >= zone.level;
          const visited = state.world.visited.includes(b.id);
          const button = el(
            'button',
            { type: 'button', class: 'btn places__go', disabled: !open },
            open ? 'Travel here' : `Opens at level ${zone.level}`,
          );
          button.addEventListener('click', () => {
            modal.close();
            onTravel(b.id);
          });
          return el(
            'li',
            { class: 'places__item' },
            el(
              'span',
              { class: 'places__name' },
              b.name,
              visited ? el('span', { class: 'places__visited' }, ' ✓ visited') : null,
            ),
            el('span', { class: 'places__zone' }, zone.name),
            button,
          );
        }),
      );

      modal.body.replaceChildren(
        el('div', { class: 'world-map' }, canvas),
        el(
          'p',
          { class: 'field__help' },
          `Open areas: ${ZONES.filter((z) => z.level <= level)
            .map((z) => z.name)
            .join(', ')}.`,
        ),
        places,
      );
      modal.open();
    },
  };
}

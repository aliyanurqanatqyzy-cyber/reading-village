import type { PanelId } from '../../game/interiors.js';
import { bookshelfPanel } from './bookshelf.js';
import { cabinDeskPanel } from './cabin-desk.js';
import { comingSoonPanel } from './coming-soon.js';
import { libraryPanel } from './library.js';
import { bookshopPanel, cafePanel, lookoutPanel, stationPanel } from './places.js';
import { shopPanel } from './shop.js';
import type { PanelDefinition } from './panel-host.js';

/** Panels opened from furniture. The wardrobe is special: it opens the character creator. */
export const PANELS: Readonly<Record<Exclude<PanelId, 'wardrobe'>, PanelDefinition>> = {
  'cabin-desk': cabinDeskPanel,
  library: libraryPanel,
  bookshelf: bookshelfPanel,
  shop: shopPanel,
  bookshop: bookshopPanel,
  cafe: cafePanel,
  station: stationPanel,
  lookout: lookoutPanel,
  'clock-tower': comingSoonPanel(
    'clock-tower',
    'Clock Tower',
    'var(--building-clock-tower)',
    'The clockmaker is still oiling the gears. Soon this chair will have a reading timer that adds your minutes and pages.',
  ),
  observatory: comingSoonPanel(
    'observatory',
    'Stats Observatory',
    'var(--building-observatory)',
    'The telescope is being polished. Soon it will show your books per month, pages per week and a streak calendar.',
  ),
  'post-office': comingSoonPanel(
    'post-office',
    'Post Office',
    'var(--building-post-office)',
    'The ink is still drying. Soon you can write letters to your future self about the books you read.',
  ),
};

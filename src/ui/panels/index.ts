import type { PanelId } from '../../game/interiors.js';
import { bookshelfPanel } from './bookshelf.js';
import { cabinDeskPanel } from './cabin-desk.js';
import { clockTowerPanel } from './clock-tower.js';
import { observatoryPanel } from './observatory.js';
import { postOfficePanel } from './post-office.js';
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
  'clock-tower': clockTowerPanel,
  observatory: observatoryPanel,
  'post-office': postOfficePanel,
};

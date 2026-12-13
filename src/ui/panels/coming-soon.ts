import type { BuildingId } from '../../game/map.js';
import { el } from '../dom.js';
import type { PanelDefinition } from './panel-host.js';
import { section } from './widgets.js';

/** A friendly placeholder for buildings whose tools arrive in a later update. */
export function comingSoonPanel(
  building: BuildingId,
  title: string,
  accent: string,
  text: string,
): PanelDefinition {
  return {
    title,
    accent,
    building,
    render(root) {
      root.append(
        section('Almost ready', `${building}-soon`, el('p', { class: 'card__text' }, text)),
      );
    },
  };
}

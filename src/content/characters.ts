import type { Appearance, CharacterStyle } from '../core/types.js';
import { SHOP_ITEMS } from './shop.js';

/** A choice in the character creator. `name` is read out by screen readers. */
export interface Option<T extends string = string> {
  id: T;
  name: string;
}

export const CHARACTER_STYLES: readonly Option<CharacterStyle>[] = [
  { id: 'short', name: 'Short hair' },
  { id: 'braid', name: 'Long braid' },
  { id: 'curls', name: 'Curly bun' },
  { id: 'beanie', name: 'Pom-pom hat' },
];

export const HAIR_COLORS: readonly Option[] = [
  { id: '#2B2330', name: 'Black' },
  { id: '#4A3428', name: 'Dark brown' },
  { id: '#7A4B2A', name: 'Chestnut' },
  { id: '#B5502E', name: 'Auburn' },
  { id: '#E8C15A', name: 'Blonde' },
  { id: '#C9D2DE', name: 'Silver' },
  { id: '#FF8FC7', name: 'Pink' },
  { id: '#2EC4B6', name: 'Teal' },
];

export const SKIN_TONES: readonly Option[] = [
  { id: '#FBE0C8', name: 'Very light' },
  { id: '#F0C8A0', name: 'Light' },
  { id: '#D9A57A', name: 'Medium light' },
  { id: '#B97E55', name: 'Medium' },
  { id: '#8D5A3B', name: 'Medium dark' },
  { id: '#5E3A28', name: 'Dark' },
];

export const OUTFIT_COLORS: readonly Option[] = [
  { id: '#3D7BF0', name: 'Cobalt' },
  { id: '#E84A8A', name: 'Raspberry' },
  { id: '#18B892', name: 'Jade' },
  { id: '#FF8A3D', name: 'Tangerine' },
  { id: '#6C5CE7', name: 'Violet' },
  { id: '#F2453D', name: 'Red' },
  { id: '#FFC933', name: 'Sunflower' },
  { id: '#7BC74D', name: 'Leaf green' },
  { id: '#2A3550', name: 'Navy' },
  { id: '#F4F1F8', name: 'Snow white' },
];

/** Extra outfit colours from the market stall. Shown locked until bought. */
export const SHOP_OUTFIT_COLORS: ReadonlyArray<Option & { itemId: string }> = SHOP_ITEMS.filter(
  (i) => i.category === 'outfit',
).map((i) => ({ id: i.color, name: i.name, itemId: i.id }));

const ALL_OUTFIT_COLORS: readonly Option[] = [...OUTFIT_COLORS, ...SHOP_OUTFIT_COLORS];

export const DEFAULT_APPEARANCE: Readonly<Appearance> = Object.freeze({
  style: 'short',
  hair: '#4A3428',
  skin: '#F0C8A0',
  coat: '#3D7BF0',
  scarf: '#FFC933',
});

export const MAX_NAME_LENGTH = 20;

const has = (list: readonly Option[], id: unknown): id is string =>
  typeof id === 'string' && list.some((o) => o.id === id);

/** Keeps only valid choices; anything unknown falls back to the default. */
export function sanitizeAppearance(raw: unknown): Appearance {
  const value = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    style: has(CHARACTER_STYLES, value.style)
      ? (value.style as CharacterStyle)
      : DEFAULT_APPEARANCE.style,
    hair: has(HAIR_COLORS, value.hair) ? value.hair : DEFAULT_APPEARANCE.hair,
    skin: has(SKIN_TONES, value.skin) ? value.skin : DEFAULT_APPEARANCE.skin,
    coat: has(ALL_OUTFIT_COLORS, value.coat) ? value.coat : DEFAULT_APPEARANCE.coat,
    scarf: has(ALL_OUTFIT_COLORS, value.scarf) ? value.scarf : DEFAULT_APPEARANCE.scarf,
  };
}

/** Trims spaces and limits the length. Returns '' if nothing is left. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

export function randomAppearance(random: () => number = Math.random): Appearance {
  const pickId = <T extends string>(list: readonly Option<T>[]): T => {
    const option = list[Math.floor(random() * list.length)] ?? list[0];
    if (!option) throw new Error('Empty option list');
    return option.id;
  };
  const coat = pickId(OUTFIT_COLORS);
  let scarf = pickId(OUTFIT_COLORS);
  if (scarf === coat)
    scarf =
      OUTFIT_COLORS[(OUTFIT_COLORS.findIndex((o) => o.id === coat) + 3) % OUTFIT_COLORS.length]
        ?.id ?? scarf;
  return {
    style: pickId(CHARACTER_STYLES),
    hair: pickId(HAIR_COLORS),
    skin: pickId(SKIN_TONES),
    coat,
    scarf,
  };
}

const NAME_IDEAS = [
  'Hazel',
  'Juniper',
  'Rowan',
  'Marlo',
  'Sage',
  'Ollie',
  'Indigo',
  'Fern',
  'Arlo',
  'Nova',
];

export function randomName(random: () => number = Math.random): string {
  return NAME_IDEAS[Math.floor(random() * NAME_IDEAS.length)] ?? 'Traveler';
}

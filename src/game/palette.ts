/**
 * World colors for every season. UI colors live in styles/tokens.css;
 * these are only used to draw the canvas world.
 */

import type { Season } from './types.js';

export interface WorldPalette {
  snowy: boolean;
  ink: string;
  shadow: string;
  pathGap: string;
  stone: readonly string[];
  stoneLight: string;
  stoneDark: string;
  plaza: readonly string[];
  trunk: string;
  trunkDark: string;
  timber: string;
  door: string;
  doorDark: string;
  glass: string;
  glassLight: string;
  metal: string;
  metalLight: string;
  lamplight: string;
  foundation: string;
  foundationDark: string;
  water: string;
  waterLight: string;
  waterDark: string;
  foam: string;
  sand: string;
  sandDetail: string;
  sandWet: string;
  grass: string;
  grassDetail: readonly string[];
  leaf: string;
  leafDark: string;
  leafLight: string;
  roundLeaf: string;
  roundLeafDark: string;
  roundLeafLight: string;
  snow: string;
  snowShade: string;
  flowers: readonly string[];
}

const shared = {
  snow: '#F4F8F9',
  snowShade: '#C9D7DE',
  ink: '#23334F',
  shadow: 'rgba(35, 51, 79, 0.28)',
  pathGap: '#6F6A60',
  stone: ['#A9A496', '#B4AE9F', '#9E998C'],
  stoneLight: '#C9C4B6',
  stoneDark: '#7C776C',
  plaza: ['#BDB6A6', '#C6C0B1', '#B2AB9B'],
  trunk: '#5E4636',
  trunkDark: '#47342A',
  timber: '#5A4334',
  door: '#6B4A35',
  doorDark: '#523829',
  glass: '#9DB7C9',
  glassLight: '#C4D6E2',
  metal: '#2E3A46',
  metalLight: '#4A5A68',
  lamplight: '#F2B84B',
  foundation: '#8C877C',
  foundationDark: '#6C685F',
  waterDark: '#3C5C78',
  sandWet: '#B9B09A',
};

export const WORLD_PALETTES: Readonly<Record<Season, WorldPalette>> = Object.freeze({
  winter: {
    ...shared,
    snowy: true,
    grass: '#DCE5E8',
    grassDetail: ['#C8D5DB', '#EEF3F5', '#B4C6C9'],
    pathGap: '#7E7A71',
    sand: '#D3CEC2',
    sandDetail: '#BDB6A6',
    water: '#4D7090',
    waterLight: '#7FA3BC',
    foam: '#E9F0F2',
    leaf: '#3E6B57',
    leafDark: '#2C4F42',
    leafLight: '#5A8A70',
    roundLeaf: '#E4ECEF',
    roundLeafDark: '#BACAD2',
    roundLeafLight: '#FFFFFF',
    snow: '#F4F8F9',
    snowShade: '#C9D7DE',
    flowers: [],
  },
  spring: {
    ...shared,
    snowy: false,
    grass: '#8DB37A',
    grassDetail: ['#7AA36A', '#A5C98E', '#6E9660'],
    sand: '#DCCFA8',
    sandDetail: '#C8B98E',
    water: '#4F86A6',
    waterLight: '#86B6CF',
    foam: '#E7F1F2',
    leaf: '#4F8A5B',
    leafDark: '#386B47',
    leafLight: '#73AA72',
    roundLeaf: '#E7B7C8',
    roundLeafDark: '#C98FA6',
    roundLeafLight: '#F6D9E3',
    flowers: ['#F2B84B', '#E9A6C1', '#FFFFFF', '#B8A6E6'],
  },
  summer: {
    ...shared,
    snowy: false,
    grass: '#78A65C',
    grassDetail: ['#66934D', '#8FBA6C', '#5A8544'],
    sand: '#E0D0A0',
    sandDetail: '#CCB984',
    water: '#3F84A8',
    waterLight: '#7DB9D6',
    foam: '#E8F3F4',
    leaf: '#3F7A4A',
    leafDark: '#2C5C38',
    leafLight: '#5E9A5C',
    roundLeaf: '#4F8C4C',
    roundLeafDark: '#386B39',
    roundLeafLight: '#72A963',
    flowers: ['#F2B84B', '#E35D5D', '#FFFFFF', '#7FA6E0'],
  },
  autumn: {
    ...shared,
    snowy: false,
    grass: '#A2A464',
    grassDetail: ['#8F9256', '#B6B474', '#C59A4E'],
    sand: '#D8C79C',
    sandDetail: '#C1AE82',
    water: '#4A7891',
    waterLight: '#80A9BE',
    foam: '#E6EEEF',
    leaf: '#46705A',
    leafDark: '#324F41',
    leafLight: '#5F8A6C',
    roundLeaf: '#D0803A',
    roundLeafDark: '#A85B2C',
    roundLeafLight: '#E8A84E',
    flowers: ['#C9763A', '#E0A43A', '#8A5A3B'],
  },
});

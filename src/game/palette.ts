/**
 * World colours for every season. UI colours live in styles/tokens.css;
 * these are only used to draw the canvas world.
 *
 * Idea: bright, cheerful "dopamine" colours, but each season has ONE hero colour
 * (spring pink, summer turquoise, autumn orange, winter string lights)
 * and calmer ground colours, so the village stays readable.
 */
import type { Season } from './types.js';

/** Leaf colours for one kind of round tree. */
export interface TreeColors {
  leaf: string;
  dark: string;
  light: string;
  /** Small dots on the crown: blossoms or fruit. Null for none. */
  dots: string | null;
}

export interface WorldPalette {
  season: Season;
  snowy: boolean;
  ink: string;
  shadow: string;

  grass: string;
  grassDetail: readonly string[];
  flowers: readonly string[];

  pathGap: string;
  stone: readonly string[];
  stoneLight: string;
  stoneDark: string;
  plaza: readonly string[];

  sand: string;
  sandDetail: string;
  sandWet: string;
  water: string;
  waterLight: string;
  waterDark: string;
  foam: string;

  trunk: string;
  trunkDark: string;
  leaf: string;
  leafDark: string;
  leafLight: string;
  roundTrees: readonly TreeColors[];

  timber: string;
  wood: string;
  woodDark: string;
  glass: string;
  glassLight: string;
  metal: string;
  metalLight: string;
  lamplight: string;
  foundation: string;
  foundationDark: string;

  snow: string;
  snowShade: string;
  /** Bulb colours for string lights on roofs. Empty = no lights this season. */
  stringLights: readonly string[];
}

/** Colours that do not change with the seasons. */
const shared = {
  ink: '#1D2B4F',
  shadow: 'rgba(29, 43, 79, 0.26)',
  trunk: '#7A4B3A',
  trunkDark: '#5A3528',
  timber: '#6A4030',
  wood: '#B8743F',
  woodDark: '#86502B',
  metal: '#2A3550',
  metalLight: '#46557A',
  lamplight: '#FFC933',
  snow: '#F7FBFF',
  snowShade: '#BFD6F2',
  stringLights: [] as readonly string[],
};

const spring: WorldPalette = {
  ...shared,
  season: 'spring',
  snowy: false,
  grass: '#7FD858',
  grassDetail: ['#68C447', '#A2EC7A', '#58B33E'],
  flowers: ['#FF4F6D', '#FFD23F', '#B36BFF', '#FF8FC7', '#FFFFFF'],
  pathGap: '#B49E86',
  stone: ['#EDE0CF', '#E2D2BE', '#F4EADC'],
  stoneLight: '#FFF8EE',
  stoneDark: '#C2AB90',
  plaza: ['#FFD9E6', '#F7CBDA', '#FFE6EE'],
  sand: '#FBE6B4',
  sandDetail: '#EBCD8C',
  sandWet: '#E2C68E',
  water: '#36B5F0',
  waterLight: '#A5E8FF',
  waterDark: '#1D8ED2',
  foam: '#FFFFFF',
  leaf: '#2FA866',
  leafDark: '#1F8050',
  leafLight: '#5CD38A',
  roundTrees: [
    { leaf: '#FF9FCF', dark: '#F06FAE', light: '#FFD6EC', dots: '#FFFFFF' }, // cherry blossom
    { leaf: '#FFFFFF', dark: '#F7CFE4', light: '#FFFFFF', dots: '#FF8FC7' }, // white blossom
    { leaf: '#5CCB5F', dark: '#3AA34B', light: '#93E67F', dots: null },
  ],
  glass: '#8FD8FF',
  glassLight: '#E3F7FF',
  foundation: '#C9B8A6',
  foundationDark: '#9E8B76',
};

const summer: WorldPalette = {
  ...shared,
  season: 'summer',
  snowy: false,
  grass: '#4CCB4A',
  grassDetail: ['#38B43C', '#78E26A', '#2E9C36'],
  flowers: ['#FFC928', '#FF4D4D', '#FFFFFF', '#4D8BFF'],
  pathGap: '#A89A86',
  stone: ['#E3DDD1', '#D6CEBF', '#EDE8DF'],
  stoneLight: '#FFFFFF',
  stoneDark: '#B3A792',
  plaza: ['#FFE9B0', '#FADD98', '#FFF1C9'],
  sand: '#FFE08A',
  sandDetail: '#F0C762',
  sandWet: '#E3BC6A',
  water: '#14B8D9',
  waterLight: '#9BF3FF',
  waterDark: '#0A8BBE',
  foam: '#FFFFFF',
  leaf: '#1E9B57',
  leafDark: '#127443',
  leafLight: '#3FC274',
  roundTrees: [
    { leaf: '#3FBF4F', dark: '#2A9A3F', light: '#7BE06A', dots: '#FF3B3B' }, // apple tree
    { leaf: '#36B04A', dark: '#228A38', light: '#6FD763', dots: '#FFA51F' }, // orange tree
    { leaf: '#2FA548', dark: '#1D8138', light: '#62CC5E', dots: null },
  ],
  glass: '#7FDBFF',
  glassLight: '#E0F9FF',
  foundation: '#C2B6A3',
  foundationDark: '#968A76',
};

const autumn: WorldPalette = {
  ...shared,
  season: 'autumn',
  snowy: false,
  grass: '#A8CC46',
  grassDetail: ['#8FB53A', '#FF8A2A', '#C9E066', '#E8402F'], // with fallen leaves
  flowers: ['#FF6B1A', '#E8402F', '#FFC233', '#8A3FD1'],
  pathGap: '#A98D6E',
  stone: ['#E6CDAB', '#DABD97', '#F0DCC0'],
  stoneLight: '#FFF1DC',
  stoneDark: '#B6936B',
  plaza: ['#FFD3A8', '#F7C48F', '#FFE0BF'],
  sand: '#F2D39A',
  sandDetail: '#DDB673',
  sandWet: '#CFA868',
  water: '#2E9BD6',
  waterLight: '#93D9FA',
  waterDark: '#1D76AE',
  foam: '#F2FAFF',
  leaf: '#1F8A62',
  leafDark: '#146647',
  leafLight: '#38AD7E',
  roundTrees: [
    { leaf: '#FF7A1A', dark: '#E2501E', light: '#FFB23F', dots: null },
    { leaf: '#E8402F', dark: '#B92B24', light: '#FF7A55', dots: null },
    { leaf: '#FFC233', dark: '#E8961C', light: '#FFE07A', dots: null },
  ],
  glass: '#FFD98A', // warm light inside, autumn afternoons get dark early
  glassLight: '#FFF3CF',
  foundation: '#C4A98B',
  foundationDark: '#987D60',
};

const winter: WorldPalette = {
  ...shared,
  season: 'winter',
  snowy: true,
  grass: '#F3F8FF',
  grassDetail: ['#DCE8F7', '#FFFFFF', '#C7DAF0'],
  flowers: [],
  pathGap: '#8794AA',
  stone: ['#C3CCDB', '#B6C1D3', '#D0D8E4'],
  stoneLight: '#EEF3FA',
  stoneDark: '#8F9BB2',
  plaza: ['#D9E1F2', '#CBD5EA', '#E6ECF8'],
  sand: '#E7EEF8',
  sandDetail: '#C9D6E8',
  sandWet: '#BFD0E6',
  water: '#3FA7E0',
  waterLight: '#BDEBFF',
  waterDark: '#2A7FC0',
  foam: '#FFFFFF',
  leaf: '#14946E',
  leafDark: '#0E6E54',
  leafLight: '#32B88A',
  roundTrees: [
    { leaf: '#FFFFFF', dark: '#C9DCF3', light: '#FFFFFF', dots: null },
    { leaf: '#EAF3FF', dark: '#B5CDEB', light: '#FFFFFF', dots: '#FF4D6D' }, // winter berries
    { leaf: '#FFFFFF', dark: '#D3E2F5', light: '#FFFFFF', dots: null },
  ],
  glass: '#FFD36B', // windows glow warmly all winter
  glassLight: '#FFF0C2',
  foundation: '#B4BDCC',
  foundationDark: '#8590A6',
  stringLights: ['#FF4D6D', '#FFD23F', '#3DDC97', '#4CC9F0', '#B983FF'],
};

export const WORLD_PALETTES: Readonly<Record<Season, WorldPalette>> = Object.freeze({
  spring,
  summer,
  autumn,
  winter,
});

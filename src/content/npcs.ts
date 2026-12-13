import type { Appearance } from '../core/types.js';

export type NpcId = 'olive' | 'wren' | 'barnaby' | 'pip' | 'mabel' | 'rowan' | 'tilly';

/** A line someone says. Quotes always name their source. */
export interface Line {
  text: string;
  source?: string;
}

export interface NpcDef {
  id: NpcId;
  name: string;
  /** Owls are drawn differently; people use the same art as the player. */
  kind: 'owl' | 'person';
  appearance?: Appearance;
  /** Tiles the villager walks between, in order. One tile means they stay put. */
  route: ReadonlyArray<readonly [col: number, row: number]>;
  /** Small offset in pixels, e.g. to sit on a bench or a perch. */
  offset?: readonly [x: number, y: number];
  /** Things they say when there is no quest to talk about. */
  chatter: readonly Line[];
}

/**
 * Quotes from public-domain books (first published before 1929).
 */
export const QUOTES = {
  alice: {
    text: 'Begin at the beginning, and go on till you come to the end: then stop.',
    source: "Lewis Carroll, Alice's Adventures in Wonderland (1865)",
  },
  anne: {
    text: "Isn't it nice to think that tomorrow is a new day with no mistakes in it yet?",
    source: 'L. M. Montgomery, Anne of Green Gables (1908)',
  },
  austen: {
    text: 'I declare after all there is no enjoyment like reading!',
    source: 'Jane Austen, Pride and Prejudice (1813)',
  },
  garden: {
    text: 'If you look the right way, you can see that the whole world is a garden.',
    source: 'Frances Hodgson Burnett, The Secret Garden (1911)',
  },
  walden: {
    text: 'How many a man has dated a new era in his life from the reading of a book.',
    source: 'Henry David Thoreau, Walden (1854)',
  },
  waldenWealth: {
    text: 'Books are the treasured wealth of the world and the fit inheritance of generations and nations.',
    source: 'Henry David Thoreau, Walden (1854)',
  },
  willows: {
    text: 'There is nothing—absolutely nothing—half so much worth doing as simply messing about in boats.',
    source: 'Kenneth Grahame, The Wind in the Willows (1908)',
  },
  littleWomen: {
    text: "I'm not afraid of storms, for I'm learning how to sail my ship.",
    source: 'Louisa May Alcott, Little Women (1868)',
  },
} satisfies Record<string, Line>;

export const NPCS: Readonly<Record<NpcId, NpcDef>> = {
  olive: {
    id: 'olive',
    name: 'Olive the Owl',
    kind: 'owl',
    route: [[48, 30]],
    offset: [0, -20], // sitting on the perch
    chatter: [
      { text: 'Hoo! Every page you read lights the way a little further.' },
      QUOTES.waldenWealth,
      QUOTES.alice,
    ],
  },
  wren: {
    id: 'wren',
    name: 'Wren',
    kind: 'person',
    appearance: {
      style: 'curls',
      hair: '#2B2330',
      skin: '#8D5A3B',
      coat: '#FFC933',
      scarf: '#6C5CE7',
    },
    route: [[41, 33]],
    offset: [0, -5], // sitting on the bench
    chatter: [
      { text: "Shh, I'm at the best part. …All right, one quote, then back to my book:" },
      QUOTES.anne,
      QUOTES.austen,
    ],
  },
  barnaby: {
    id: 'barnaby',
    name: 'Old Barnaby',
    kind: 'person',
    appearance: {
      style: 'beanie',
      hair: '#C9D2DE',
      skin: '#F0C8A0',
      coat: '#7BC74D',
      scarf: '#F2453D',
    },
    route: [
      [27, 58],
      [35, 58],
      [42, 58],
      [35, 56],
    ],
    chatter: [
      { text: 'I read by the fire every evening. The lake listens, I think.' },
      QUOTES.willows,
      QUOTES.littleWomen,
    ],
  },
  mabel: {
    id: 'mabel',
    name: 'Mabel the Bookseller',
    kind: 'person',
    appearance: {
      style: 'braid',
      hair: '#C9D2DE',
      skin: '#B97E55',
      coat: '#6C5CE7',
      scarf: '#FFC933',
    },
    route: [
      [83, 24],
      [88, 24],
    ],
    chatter: [
      { text: 'Every book on my shelf is free to read. The best kind of shop, really.' },
      QUOTES.waldenWealth,
      QUOTES.austen,
    ],
  },
  rowan: {
    id: 'rowan',
    name: 'Rowan the Storyteller',
    kind: 'person',
    appearance: {
      style: 'short',
      hair: '#2B2330',
      skin: '#5E3A28',
      coat: '#7BC74D',
      scarf: '#FF8A3D',
    },
    route: [
      [36, 6],
      [40, 6],
    ],
    chatter: [
      { text: 'Pull up a log. The fire is warm and the story is long.' },
      QUOTES.willows,
      QUOTES.alice,
    ],
  },
  tilly: {
    id: 'tilly',
    name: 'Tilly the Conductor',
    kind: 'person',
    appearance: {
      style: 'beanie',
      hair: '#E8C15A',
      skin: '#FBE0C8',
      coat: '#F2453D',
      scarf: '#2A3550',
    },
    route: [
      [10, 27],
      [10, 32],
    ],
    chatter: [
      { text: 'All aboard for the book worlds! Tickets are pages, of course.' },
      QUOTES.garden,
      QUOTES.anne,
    ],
  },
  pip: {
    id: 'pip',
    name: 'Pip the Postman',
    kind: 'person',
    appearance: {
      style: 'short',
      hair: '#B5502E',
      skin: '#D9A57A',
      coat: '#3D7BF0',
      scarf: '#F2453D',
    },
    route: [
      [63, 54],
      [63, 48],
      [50, 48],
      [63, 48],
    ],
    chatter: [
      { text: 'Letters, parcels, library notices… a postman reads more than you think!' },
      QUOTES.walden,
      QUOTES.garden,
    ],
  },
};

/** What Olive says the first time you arrive. */
export const OWL_WELCOME: readonly string[] = [
  'Hoo, hello! Welcome to Reading Village. I am Olive, the librarian.',
  'Read your books, log your pages at the desk in your cabin, and the village will grow with you.',
  'Each new level opens a new part of the village. Come and see me on the square when you are ready for a task!',
];

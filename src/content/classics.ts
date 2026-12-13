import { REWARD_BOOKS } from './reward-books.js';

/**
 * Public-domain classics on the Bookshop shelf, with links to their free text
 * on Project Gutenberg. Adding one to your list is free.
 */
export interface Classic {
  id: string;
  title: string;
  author: string;
  year: number;
  pages: number;
  color: string;
  url: string;
}

const gutenberg = (n: number) => `https://www.gutenberg.org/ebooks/${n}`;

export const BOOKSHOP_CLASSICS: readonly Classic[] = [
  {
    id: 'classic-jungle-book',
    title: 'The Jungle Book',
    author: 'Rudyard Kipling',
    year: 1894,
    pages: 250,
    color: '#18B892',
    url: gutenberg(236),
  },
  {
    id: 'classic-time-machine',
    title: 'The Time Machine',
    author: 'H. G. Wells',
    year: 1895,
    pages: 120,
    color: '#2A3550',
    url: gutenberg(35),
  },
  {
    id: 'classic-call-of-the-wild',
    title: 'The Call of the Wild',
    author: 'Jack London',
    year: 1903,
    pages: 140,
    color: '#2F6BE0',
    url: gutenberg(215),
  },
  {
    id: 'classic-christmas-carol',
    title: 'A Christmas Carol',
    author: 'Charles Dickens',
    year: 1843,
    pages: 110,
    color: '#C8342D',
    url: gutenberg(46),
  },
  {
    id: 'classic-railway-children',
    title: 'The Railway Children',
    author: 'E. Nesbit',
    year: 1906,
    pages: 230,
    color: '#FF8A3D',
    url: gutenberg(1874),
  },
  {
    id: 'classic-five-children',
    title: 'Five Children and It',
    author: 'E. Nesbit',
    year: 1902,
    pages: 220,
    color: '#FFC933',
    url: gutenberg(778),
  },
  {
    id: 'classic-tom-sawyer',
    title: 'The Adventures of Tom Sawyer',
    author: 'Mark Twain',
    year: 1876,
    pages: 270,
    color: '#CC3374',
    url: gutenberg(74),
  },
  {
    id: 'classic-kidnapped',
    title: 'Kidnapped',
    author: 'Robert Louis Stevenson',
    year: 1886,
    pages: 300,
    color: '#6C5CE7',
    url: gutenberg(421),
  },
  {
    id: 'classic-emma',
    title: 'Emma',
    author: 'Jane Austen',
    year: 1815,
    pages: 470,
    color: '#CC3374',
    url: gutenberg(158),
  },
  {
    id: 'classic-velveteen-rabbit',
    title: 'The Velveteen Rabbit',
    author: 'Margery Williams',
    year: 1922,
    pages: 40,
    color: '#FFC933',
    url: gutenberg(11757),
  },
  {
    id: 'classic-moby-dick',
    title: 'Moby-Dick',
    author: 'Herman Melville',
    year: 1851,
    pages: 620,
    color: '#2F6BE0',
    url: gutenberg(2701),
  },
  {
    id: 'classic-monte-cristo',
    title: 'The Count of Monte Cristo',
    author: 'Alexandre Dumas',
    year: 1844,
    pages: 1200,
    color: '#2A3550',
    url: gutenberg(1184),
  },
];

/** Any classic we know a free link for: level rewards and the Bookshop shelf. */
export function freeTextUrl(bookId: string): string | null {
  return (
    REWARD_BOOKS.find((b) => b.id === bookId)?.url ??
    BOOKSHOP_CLASSICS.find((b) => b.id === bookId)?.url ??
    null
  );
}

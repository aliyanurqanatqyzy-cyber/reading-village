/**
 * A classic for every new level. All are public domain,
 * with a link to the free text on Project Gutenberg.
 */
export interface RewardBook {
  id: string;
  level: number;
  title: string;
  author: string;
  year: number;
  pages: number;
  color: string;
  url: string;
}

const gutenberg = (n: number) => `https://www.gutenberg.org/ebooks/${n}`;

export const REWARD_BOOKS: readonly RewardBook[] = [
  {
    id: 'reward-alice',
    level: 2,
    title: "Alice's Adventures in Wonderland",
    author: 'Lewis Carroll',
    year: 1865,
    pages: 200,
    color: '#2F6BE0',
    url: gutenberg(11),
  },
  {
    id: 'reward-little-women',
    level: 3,
    title: 'Little Women',
    author: 'Louisa May Alcott',
    year: 1868,
    pages: 450,
    color: '#CC3374',
    url: gutenberg(514),
  },
  {
    id: 'reward-sherlock',
    level: 4,
    title: 'The Adventures of Sherlock Holmes',
    author: 'Arthur Conan Doyle',
    year: 1892,
    pages: 300,
    color: '#2A3550',
    url: gutenberg(1661),
  },
  {
    id: 'reward-peter-pan',
    level: 5,
    title: 'Peter Pan',
    author: 'J. M. Barrie',
    year: 1911,
    pages: 190,
    color: '#18B892',
    url: gutenberg(16),
  },
  {
    id: 'reward-oz',
    level: 6,
    title: 'The Wonderful Wizard of Oz',
    author: 'L. Frank Baum',
    year: 1900,
    pages: 230,
    color: '#FFC933',
    url: gutenberg(55),
  },
  {
    id: 'reward-pride',
    level: 7,
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    year: 1813,
    pages: 380,
    color: '#6C5CE7',
    url: gutenberg(1342),
  },
  {
    id: 'reward-heidi',
    level: 8,
    title: 'Heidi',
    author: 'Johanna Spyri',
    year: 1881,
    pages: 260,
    color: '#FF8A3D',
    url: gutenberg(1448),
  },
  {
    id: 'reward-black-beauty',
    level: 9,
    title: 'Black Beauty',
    author: 'Anna Sewell',
    year: 1877,
    pages: 250,
    color: '#2A3550',
    url: gutenberg(271),
  },
  {
    id: 'reward-jane-eyre',
    level: 10,
    title: 'Jane Eyre',
    author: 'Charlotte Brontë',
    year: 1847,
    pages: 500,
    color: '#C8342D',
    url: gutenberg(1260),
  },
  {
    id: 'reward-frankenstein',
    level: 11,
    title: 'Frankenstein',
    author: 'Mary Shelley',
    year: 1818,
    pages: 280,
    color: '#18B892',
    url: gutenberg(84),
  },
];

export const rewardBookForLevel = (level: number) => REWARD_BOOKS.find((b) => b.level === level);
export const rewardBookById = (id: string) => REWARD_BOOKS.find((b) => b.id === id);

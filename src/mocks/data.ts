import type { FriendProfile } from '../api/types.js';

/** Made-up friends for the demo. None of them are real people. */
export function createMockFriends(now: Date): FriendProfile[] {
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
  return [
    {
      id: 'amara',
      name: 'Amara',
      level: 6,
      booksRead: 14,
      pagesThisWeek: 212,
      favoriteBook: 'The Secret Garden',
      appearance: {
        style: 'curls',
        hair: '#2B2330',
        skin: '#5E3A28',
        coat: '#18B892',
        scarf: '#FFC933',
      },
      lastActive: daysAgo(0),
      recentBooks: [
        { title: 'The Secret Garden', author: 'Frances Hodgson Burnett' },
        { title: 'Heidi', author: 'Johanna Spyri' },
      ],
      cheersReceived: 12,
    },
    {
      id: 'theo',
      name: 'Theo',
      level: 3,
      booksRead: 5,
      pagesThisWeek: 96,
      favoriteBook: 'Treasure Island',
      appearance: {
        style: 'short',
        hair: '#E8C15A',
        skin: '#FBE0C8',
        coat: '#3D7BF0',
        scarf: '#F2453D',
      },
      lastActive: daysAgo(1),
      recentBooks: [{ title: 'Treasure Island', author: 'Robert Louis Stevenson' }],
      cheersReceived: 4,
    },
    {
      id: 'lin',
      name: 'Lin',
      level: 8,
      booksRead: 23,
      pagesThisWeek: 340,
      favoriteBook: 'Little Women',
      appearance: {
        style: 'braid',
        hair: '#2B2330',
        skin: '#F0C8A0',
        coat: '#6C5CE7',
        scarf: '#FF8FC7',
      },
      lastActive: daysAgo(0),
      recentBooks: [
        { title: 'Little Women', author: 'Louisa May Alcott' },
        { title: 'Emma', author: 'Jane Austen' },
        { title: 'Jane Eyre', author: 'Charlotte Brontë' },
      ],
      cheersReceived: 31,
    },
    {
      id: 'sofia',
      name: 'Sofia',
      level: 2,
      booksRead: 2,
      pagesThisWeek: 41,
      favoriteBook: null,
      appearance: {
        style: 'beanie',
        hair: '#B5502E',
        skin: '#D9A57A',
        coat: '#FF8A3D',
        scarf: '#2A3550',
      },
      lastActive: daysAgo(3),
      recentBooks: [],
      cheersReceived: 1,
    },
  ];
}

/** Friends you can add with a code in the demo. */
export function createJoinableFriends(now: Date): Record<string, FriendProfile> {
  return {
    'READ-2024': {
      id: 'kai',
      name: 'Kai',
      level: 4,
      booksRead: 8,
      pagesThisWeek: 150,
      favoriteBook: 'The Call of the Wild',
      appearance: {
        style: 'short',
        hair: '#4A3428',
        skin: '#8D5A3B',
        coat: '#7BC74D',
        scarf: '#3D7BF0',
      },
      lastActive: now.toISOString(),
      recentBooks: [{ title: 'The Call of the Wild', author: 'Jack London' }],
      cheersReceived: 6,
    },
  };
}

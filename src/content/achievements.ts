/** Badges for reading milestones. How they are earned lives in core/rules/achievements.ts. */
export type AchievementId =
  | 'first-book'
  | 'five-books'
  | 'ten-books'
  | 'twenty-five-books'
  | 'streak-7'
  | 'streak-30'
  | 'pages-1000'
  | 'first-note'
  | 'ten-notes'
  | 'explorer'
  | 'level-5'
  | 'first-purchase'
  | 'secret-gardener'
  | 'bookmark-hunter';

export interface AchievementDef {
  id: AchievementId;
  name: string;
  text: string;
  /** Short symbol drawn on the badge. */
  icon: string;
  color: string;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first-book',
    name: 'The last page',
    text: 'Finish your first book.',
    icon: '1',
    color: '#3D7BF0',
  },
  { id: 'five-books', name: 'Bookworm', text: 'Finish 5 books.', icon: '5', color: '#18B892' },
  {
    id: 'ten-books',
    name: 'Shelf builder',
    text: 'Finish 10 books.',
    icon: '10',
    color: '#FF8A3D',
  },
  {
    id: 'twenty-five-books',
    name: 'Library of your own',
    text: 'Finish 25 books.',
    icon: '25',
    color: '#6C5CE7',
  },
  {
    id: 'streak-7',
    name: 'A good week',
    text: 'Read 7 days in a row.',
    icon: '7',
    color: '#E84A8A',
  },
  {
    id: 'streak-30',
    name: 'A month of pages',
    text: 'Read 30 days in a row.',
    icon: '30',
    color: '#F2453D',
  },
  {
    id: 'pages-1000',
    name: 'A thousand pages',
    text: 'Log 1,000 pages.',
    icon: 'K',
    color: '#2A3550',
  },
  {
    id: 'first-note',
    name: 'Margin notes',
    text: 'Write your first note or quote.',
    icon: '✎',
    color: '#FFC933',
  },
  {
    id: 'ten-notes',
    name: 'Commonplace book',
    text: 'Write 10 notes or quotes.',
    icon: '✎',
    color: '#E8961C',
  },
  {
    id: 'explorer',
    name: 'Explorer',
    text: 'Visit every building in the village.',
    icon: '⌂',
    color: '#18B892',
  },
  { id: 'level-5', name: 'Rising reader', text: 'Reach level 5.', icon: '★', color: '#6C5CE7' },
  {
    id: 'first-purchase',
    name: 'Market day',
    text: 'Buy something at the stall.',
    icon: '¢',
    color: '#FF8A3D',
  },
  {
    id: 'bookmark-hunter',
    name: 'Bookmark hunter',
    text: 'Find all five hidden bookmarks.',
    icon: '🔖',
    color: '#FFC933',
  },
  {
    id: 'secret-gardener',
    name: 'Secret gardener',
    text: 'Find the chest in the Secret Garden.',
    icon: '✿',
    color: '#E84A8A',
  },
];

import type { NpcId } from './npcs.js';

export type QuestType = 'story' | 'daily' | 'weekly';

export type Goal =
  | { kind: 'pages'; count: number }
  | { kind: 'minutes'; count: number }
  | { kind: 'finish'; count: number }
  | { kind: 'addBook'; count: number }
  | { kind: 'visit'; place: string; placeName: string }
  | { kind: 'streak'; count: number }
  | { kind: 'readingDays'; count: number }
  | { kind: 'noteOnChapter'; chapter: string }
  | { kind: 'finishBook'; bookId: string; bookTitle: string };

export interface QuestDef {
  id: string;
  type: QuestType;
  title: string;
  /** What the player has to do, in a few words. */
  task: string;
  goal: Goal;
  reward: { xp: number; coins: number };
  /** Story quests come from a villager, one after another. */
  giver?: NpcId;
  requires?: string;
  /** Hidden until the player reaches this level (for quests in later zones). */
  minLevel?: number;
  offer?: string;
  /** Said when the player comes back before the task is done. */
  reminder?: string;
  thanks?: string;
}

export const QUESTS: readonly QuestDef[] = [
  // ---- Olive: the first steps
  {
    id: 'olive-first-pages',
    type: 'story',
    giver: 'olive',
    title: 'First pages',
    task: 'Read 20 pages',
    goal: { kind: 'pages', count: 20 },
    reward: { xp: 60, coins: 15 },
    offer: 'Let us start small. Read 20 pages, then log them at your desk at home.',
    reminder: 'Twenty pages, then log them at your desk. You can do it!',
    thanks: 'Splendid! A good reader is simply a reader who keeps going.',
  },
  {
    id: 'olive-own-book',
    type: 'story',
    giver: 'olive',
    requires: 'olive-first-pages',
    title: 'A book of your own',
    task: 'Add a book to your list',
    goal: { kind: 'addBook', count: 1 },
    reward: { xp: 40, coins: 10 },
    offer: 'What do YOU want to read? Add a book to your list at the Library counter.',
    reminder: 'The Library counter is just west of the square.',
    thanks: 'An excellent choice. I have heard good things about it.',
  },
  {
    id: 'olive-last-page',
    type: 'story',
    giver: 'olive',
    requires: 'olive-own-book',
    title: 'The last page',
    task: 'Finish a book',
    goal: { kind: 'finish', count: 1 },
    reward: { xp: 120, coins: 30 },
    offer: 'Now for the best feeling in the world: finish a whole book.',
    reminder: 'Take your time. The last page will wait for you.',
    thanks: 'You finished it! Go and see its spine in Bookshelf Hall.',
  },
  // ---- Wren: habits
  {
    id: 'wren-shelves',
    type: 'story',
    giver: 'wren',
    title: 'A peek at the shelves',
    task: 'Visit Bookshelf Hall',
    goal: { kind: 'visit', place: 'bookshelf', placeName: 'Bookshelf Hall' },
    reward: { xp: 30, coins: 10 },
    offer:
      'Have you been inside Bookshelf Hall? Every finished book gets a spine there. Go and look!',
    reminder: 'Bookshelf Hall is the house with the orange roof.',
    thanks: 'Lovely, isn’t it? I want a whole wall of my own one day.',
  },
  {
    id: 'wren-chapter',
    type: 'story',
    giver: 'wren',
    requires: 'wren-shelves',
    title: 'A thought about chapter 3',
    task: 'Write a note about chapter 3 of any book',
    goal: { kind: 'noteOnChapter', chapter: '3' },
    reward: { xp: 50, coins: 15 },
    offer:
      'Chapter three is where stories wake up, I think. Write a note about the third chapter of your book.',
    reminder: 'Add a note at your desk and put "3" in the chapter box.',
    thanks: 'Oh, I like that thought. You should keep a notebook!',
  },
  {
    id: 'wren-streak',
    type: 'story',
    giver: 'wren',
    requires: 'wren-chapter',
    title: 'Three days in a row',
    task: 'Read 3 days in a row',
    goal: { kind: 'streak', count: 3 },
    reward: { xp: 100, coins: 25 },
    offer: 'My secret? A little every day. Try reading three days in a row.',
    reminder: 'Even five pages count. Just keep the chain going!',
    thanks: 'Three days! Now it is a habit. Habits are like gardens.',
  },
  // ---- Barnaby (lakeside, level 2)
  {
    id: 'barnaby-minutes',
    type: 'story',
    giver: 'barnaby',
    minLevel: 2,
    title: 'Slow and steady',
    task: 'Read for 60 minutes',
    goal: { kind: 'minutes', count: 60 },
    reward: { xp: 80, coins: 20 },
    offer: 'No hurry in this village. Spend an hour with a book, in as many sittings as you like.',
    reminder: 'Add your minutes when you log pages at your desk.',
    thanks: 'An hour well spent. The lake agrees.',
  },
  {
    id: 'barnaby-stars',
    type: 'story',
    giver: 'barnaby',
    minLevel: 2,
    requires: 'barnaby-minutes',
    title: 'Look at the stars',
    task: 'Visit the Stats Observatory',
    goal: { kind: 'visit', place: 'observatory', placeName: 'the Stats Observatory' },
    reward: { xp: 40, coins: 10 },
    offer: 'Up north there is a dome with a telescope. Pay it a visit.',
    reminder: 'The Observatory is the building with the purple dome.',
    thanks: 'One day that telescope will show all your reading. Mark my words.',
  },
  // ---- Pip (lakeside, level 2)
  {
    id: 'pip-tower',
    type: 'story',
    giver: 'pip',
    minLevel: 2,
    title: 'Ask the clock',
    task: 'Visit the Clock Tower',
    goal: { kind: 'visit', place: 'clock-tower', placeName: 'the Clock Tower' },
    reward: { xp: 40, coins: 10 },
    offer: 'Could you check the Clock Tower for me? I am always running late.',
    reminder: 'The tall green tower, north of the square.',
    thanks: 'Thank you! Right on time, as usual. Well, for once.',
  },
  {
    id: 'pip-parcel',
    type: 'story',
    giver: 'pip',
    minLevel: 2,
    requires: 'pip-tower',
    title: 'A thick parcel',
    task: 'Read 150 pages',
    goal: { kind: 'pages', count: 150 },
    reward: { xp: 150, coins: 40 },
    offer: 'This parcel is heavy as a novel. Read 150 pages and I will call it even.',
    reminder: 'Keep logging those pages!',
    thanks: 'Delivered! You read faster than I walk.',
  },
  {
    id: 'pip-bookshop',
    type: 'story',
    giver: 'pip',
    requires: 'pip-parcel',
    minLevel: 3,
    title: 'A parcel for the Bookshop',
    task: 'Visit the Bookshop',
    goal: { kind: 'visit', place: 'bookshop', placeName: 'the Bookshop' },
    reward: { xp: 40, coins: 15 },
    offer:
      'Market Street is open! Could you look in at the Bookshop for me? Mabel has a parcel waiting.',
    reminder: 'Cross the bridge east of the village; the Bookshop is on the square.',
    thanks: 'Thank you! Mabel says you have excellent taste.',
  },
  // ---- Mabel (Market Street, level 3)
  {
    id: 'mabel-classics',
    type: 'story',
    giver: 'mabel',
    minLevel: 3,
    title: 'Two from my shelf',
    task: 'Add 2 books to your list',
    goal: { kind: 'addBook', count: 2 },
    reward: { xp: 60, coins: 20 },
    offer: 'My shelf is full of classics, free to read. Add two to your list. Any two!',
    reminder: 'The shelf is inside the shop, behind the counter.',
    thanks: 'Wonderful choices. Come back and tell me how they end. Well, not the ending.',
  },
  {
    id: 'mabel-finish',
    type: 'story',
    giver: 'mabel',
    minLevel: 3,
    requires: 'mabel-classics',
    title: 'Two last pages',
    task: 'Finish 2 books',
    goal: { kind: 'finish', count: 2 },
    reward: { xp: 200, coins: 50 },
    offer: 'Now the real test: finish two books. Take as long as you like.',
    reminder: 'One page at a time.',
    thanks: 'Two finished books! You are a proper reader now.',
  },
  // ---- Rowan (Forest Camp, level 5)
  {
    id: 'rowan-week',
    type: 'story',
    giver: 'rowan',
    minLevel: 5,
    title: 'Seven fires',
    task: 'Read 7 days in a row',
    goal: { kind: 'streak', count: 7 },
    reward: { xp: 250, coins: 60 },
    offer:
      'At this camp we light a fire every evening. Read seven evenings in a row, and you will have earned a story.',
    reminder: 'Do not let the fire go out!',
    thanks: 'Seven fires, seven evenings. Sit down, and I will tell you a story.',
  },
  {
    id: 'rowan-marathon',
    type: 'story',
    giver: 'rowan',
    minLevel: 5,
    requires: 'rowan-week',
    title: 'The long trail',
    task: 'Read 300 pages',
    goal: { kind: 'pages', count: 300 },
    reward: { xp: 250, coins: 60 },
    offer: 'The forest trail is long. So is this challenge: three hundred pages.',
    reminder: 'Keep walking the trail, page by page.',
    thanks: 'Three hundred pages. The forest is proud of you.',
  },
  // ---- Tilly (Train Station, level 7): trips into book worlds
  {
    id: 'tilly-wonderland',
    type: 'story',
    giver: 'tilly',
    minLevel: 7,
    title: 'Ticket to Wonderland',
    task: "Finish Alice's Adventures in Wonderland",
    goal: {
      kind: 'finishBook',
      bookId: 'reward-alice',
      bookTitle: "Alice's Adventures in Wonderland",
    },
    reward: { xp: 200, coins: 60 },
    offer: 'First stop: Wonderland! Finish the book about Alice, and the trip is yours.',
    reminder: 'You will find Alice on your reading list, if you reached level 2.',
    thanks: 'Welcome back from Wonderland! Mind the rabbit holes.',
  },
  {
    id: 'tilly-oz',
    type: 'story',
    giver: 'tilly',
    minLevel: 7,
    requires: 'tilly-wonderland',
    title: 'Ticket to Oz',
    task: 'Finish The Wonderful Wizard of Oz',
    goal: { kind: 'finishBook', bookId: 'reward-oz', bookTitle: 'The Wonderful Wizard of Oz' },
    reward: { xp: 200, coins: 60 },
    offer: 'Next stop: the Emerald City. Finish the book about Oz.',
    reminder: 'Follow the yellow brick road. Page by page.',
    thanks: 'There is no place like the village, is there?',
  },
  {
    id: 'tilly-neverland',
    type: 'story',
    giver: 'tilly',
    minLevel: 7,
    requires: 'tilly-oz',
    title: 'Ticket to Neverland',
    task: 'Finish Peter Pan',
    goal: { kind: 'finishBook', bookId: 'reward-peter-pan', bookTitle: 'Peter Pan' },
    reward: { xp: 200, coins: 60 },
    offer: 'Last stop: second star to the right. Finish Peter Pan.',
    reminder: 'Think happy thoughts and keep reading.',
    thanks: 'All three worlds! You are our most travelled passenger.',
  },
  // ---- Daily and weekly
  {
    id: 'daily-pages',
    type: 'daily',
    title: 'Daily pages',
    task: 'Read 10 pages today',
    goal: { kind: 'pages', count: 10 },
    reward: { xp: 25, coins: 5 },
  },
  {
    id: 'daily-cafe',
    type: 'daily',
    minLevel: 3,
    title: 'Café special',
    task: 'Read 20 pages today',
    goal: { kind: 'pages', count: 20 },
    reward: { xp: 30, coins: 10 },
  },
  {
    id: 'daily-minutes',
    type: 'daily',
    title: 'A quiet quarter hour',
    task: 'Read for 15 minutes today',
    goal: { kind: 'minutes', count: 15 },
    reward: { xp: 20, coins: 5 },
  },
  {
    id: 'weekly-pages',
    type: 'weekly',
    title: 'A hundred pages',
    task: 'Read 100 pages this week',
    goal: { kind: 'pages', count: 100 },
    reward: { xp: 120, coins: 30 },
  },
  {
    id: 'weekly-days',
    type: 'weekly',
    title: 'Five good days',
    task: 'Read on 5 days this week',
    goal: { kind: 'readingDays', count: 5 },
    reward: { xp: 150, coins: 40 },
  },
];

export function questById(id: string): QuestDef | undefined {
  return QUESTS.find((q) => q.id === id);
}

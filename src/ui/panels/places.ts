/** Panels for the places that open at level 3 and higher. */
import { BOOKSHOP_CLASSICS, type Classic } from '../../content/classics.js';
import { QUOTES } from '../../content/npcs.js';
import { questById } from '../../content/quests.js';
import { REWARD_BOOKS } from '../../content/reward-books.js';
import { createBook, dayKey, progressOf } from '../../core/rules/books.js';
import { ownReading, questProgress, questStatus } from '../../core/rules/quests.js';
import { longestStreak, readingDays } from '../../core/rules/streak.js';
import type { GameState } from '../../core/types.js';
import { el } from '../dom.js';
import { formatDay, plural } from '../format.js';
import { claimQuest } from '../quest-log.js';
import type { PanelContext, PanelDefinition } from './panel-host.js';
import { section } from './widgets.js';

function addClassicButton(classic: Classic, state: GameState, ctx: PanelContext): HTMLElement {
  if (state.books.some((b) => b.id === classic.id))
    return el('span', { class: 'badge badge--want' }, 'On your list');
  const add = el(
    'button',
    { type: 'button', class: 'btn', 'data-key': `add-${classic.id}` },
    'Add to my list',
  );
  add.addEventListener('click', () => {
    const book = createBook(
      {
        title: classic.title,
        author: classic.author,
        totalPages: classic.pages,
        color: classic.color,
      },
      classic.id,
      ctx.now(),
    );
    ctx.dispatch({ type: 'books/added', books: [book] });
    ctx.toaster.show(`${classic.title} is on your list.`, 'success');
  });
  return add;
}

const freeLink = (classic: Classic) =>
  el(
    'a',
    { class: 'book-row__link', href: classic.url, target: '_blank', rel: 'noopener noreferrer' },
    'Read free',
    el(
      'span',
      { class: 'visually-hidden' },
      ` ${classic.title} on Project Gutenberg (opens in a new tab)`,
    ),
  );

export const bookshopPanel: PanelDefinition = {
  title: "Bookshop · Mabel's classics",
  accent: '#0f7f64',
  building: 'bookshop',
  render(root, state, ctx) {
    root.append(
      section(
        'Free to read, forever',
        'classics-heading',
        el(
          'p',
          { class: 'card__text' },
          'Every book here is in the public domain. Add one to your list, then read it free on Project Gutenberg.',
        ),
        el(
          'ul',
          { class: 'book-list' },
          ...BOOKSHOP_CLASSICS.map((classic) =>
            el(
              'li',
              { class: 'book-row' },
              el('span', {
                class: 'cover cover--sm',
                style: `--cover: ${classic.color}`,
                'aria-hidden': 'true',
              }),
              el(
                'div',
                { class: 'book-row__info' },
                el('p', { class: 'book-row__title' }, classic.title),
                el(
                  'p',
                  { class: 'book-row__meta' },
                  `${classic.author}, ${classic.year} · about ${plural(classic.pages, 'page')}`,
                ),
                freeLink(classic),
              ),
              el(
                'div',
                { class: 'btn-row book-row__actions' },
                addClassicButton(classic, state, ctx),
              ),
            ),
          ),
        ),
      ),
    );
  },
};

/** A different quote each day, the same all day long. */
export function quoteOfTheDay(now: Date) {
  const quotes = Object.values(QUOTES);
  const day = Math.floor(new Date(dayKey(now)).getTime() / 86_400_000);
  return quotes[day % quotes.length] ?? quotes[0];
}

export const cafePanel: PanelDefinition = {
  title: 'Café · The reading corner',
  accent: '#c2306f',
  building: 'cafe',
  render(root, state, ctx) {
    const quest = questById('daily-cafe');
    const now = ctx.now();
    const quote = quoteOfTheDay(now);
    const special: HTMLElement[] = [];
    if (quest) {
      const status = questStatus(quest, state, now);
      const { current, target } = questProgress(quest, state, now);
      special.push(
        el(
          'p',
          { class: 'card__text' },
          `${quest.task}. Reward: ${quest.reward.xp} XP and ${quest.reward.coins} coins.`,
        ),
      );
      special.push(
        el(
          'p',
          { class: 'progress__text' },
          status === 'claimed'
            ? 'Done for today. Come back tomorrow!'
            : `${current} of ${target} pages today`,
        ),
      );
      if (status === 'ready') {
        const claim = el(
          'button',
          { type: 'button', class: 'btn btn--primary', 'data-key': 'claim-cafe' },
          'Claim the special',
        );
        claim.addEventListener('click', () => claimQuest(ctx, ctx.toaster, quest, now));
        special.push(claim);
      }
    }
    root.append(
      section("Today's special", 'cafe-special', ...special),
      section(
        'Quote of the day',
        'cafe-quote',
        el('blockquote', { class: 'quote-of-day' }, quote?.text ?? ''),
        el('p', { class: 'dialogue__source' }, `— ${quote?.source ?? ''}`),
      ),
    );
  },
};

const WORLDS = [
  { quest: 'tilly-wonderland', book: 'reward-alice', name: 'Wonderland' },
  { quest: 'tilly-oz', book: 'reward-oz', name: 'The Land of Oz' },
  { quest: 'tilly-neverland', book: 'reward-peter-pan', name: 'Neverland' },
] as const;

export const stationPanel: PanelDefinition = {
  title: 'Train Station · Book worlds',
  accent: '#2a3550',
  building: 'station',
  render(root, state, ctx) {
    const now = ctx.now();
    root.append(
      section(
        'Departures',
        'departures',
        el(
          'p',
          { class: 'card__text' },
          'Each trip is a classic. Finish the book to arrive, then tell Tilly on the platform.',
        ),
        el(
          'ul',
          { class: 'book-list' },
          ...WORLDS.map((world) => {
            const classic = REWARD_BOOKS.find((b) => b.id === world.book);
            const book = state.books.find((b) => b.id === world.book);
            const quest = questById(world.quest);
            const status = quest ? questStatus(quest, state, now) : 'locked';
            let where = 'Not on your list yet.';
            if (book?.status === 'finished') where = 'Arrived! You finished the book.';
            else if (book) where = `${Math.round(progressOf(book) * 100)}% of the way there.`;
            let action: HTMLElement | null = null;
            if (!book && classic) action = addClassicButton({ ...classic }, state, ctx);
            return el(
              'li',
              { class: 'book-row' },
              el('span', {
                class: 'cover cover--sm',
                style: `--cover: ${classic?.color ?? '#3D7BF0'}`,
                'aria-hidden': 'true',
              }),
              el(
                'div',
                { class: 'book-row__info' },
                el('p', { class: 'book-row__title' }, `${world.name} · ${classic?.title ?? ''}`),
                el('p', { class: 'book-row__meta' }, where),
                el(
                  'span',
                  { class: `badge badge--quest-${status}` },
                  status === 'claimed'
                    ? 'Trip complete'
                    : status === 'locked'
                      ? 'Later trip'
                      : 'Ticket ready',
                ),
              ),
              action ? el('div', { class: 'btn-row book-row__actions' }, action) : null,
            );
          }),
        ),
      ),
    );
  },
};

export const lookoutPanel: PanelDefinition = {
  title: 'Hill Lookout · The view from the top',
  accent: '#0f7f64',
  building: null,
  render(root, state) {
    const log = ownReading(state);
    const pages = log.reduce((s, e) => s + e.pages, 0);
    const minutes = log.reduce((s, e) => s + e.minutes, 0);
    const finished = state.books.filter((b) => b.status === 'finished');
    const authors = new Map<string, number>();
    for (const b of finished) authors.set(b.author, (authors.get(b.author) ?? 0) + 1);
    const favourite = [...authors.entries()].sort((a, b) => b[1] - a[1])[0];
    const firstDay = [...readingDays(log)].sort()[0];
    const fact = (label: string, value: string) =>
      el('div', {}, el('dt', {}, label), el('dd', {}, value));
    root.append(
      section(
        'Your journey so far',
        'journey',
        el('p', { class: 'card__text' }, 'From up here you can see every path you have walked.'),
        el(
          'dl',
          { class: 'stats-row stats-row--grid' },
          fact('Pages logged', pages.toLocaleString()),
          fact('Hours read', (minutes / 60).toFixed(1)),
          fact('Books finished', String(finished.length)),
          fact('Days with reading', String(readingDays(log).size)),
          fact('Longest streak', plural(longestStreak(log), 'day')),
          fact('Notes and quotes', String(state.notes.length)),
        ),
        el(
          'p',
          { class: 'card__text' },
          favourite
            ? `Your favourite author so far: ${favourite[0]}.`
            : 'Finish a book to find your favourite author.',
          firstDay ? ` Your first logged reading day: ${formatDay(firstDay)}.` : '',
        ),
      ),
    );
  },
};

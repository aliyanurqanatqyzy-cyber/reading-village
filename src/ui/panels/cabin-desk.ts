import { MAX_MINUTES_IN_FORM, dayKey, pagesLeft } from '../../core/rules/books.js';
import type { Book, GameState } from '../../core/types.js';
import { el } from '../dom.js';
import { plural } from '../format.js';
import type { PanelContext, PanelDefinition } from './panel-host.js';
import { notesSection } from './notes.js';
import { bookCover, emptyState, fieldError, progressBar, section } from './widgets.js';

/** Messages next to each book's "log pages" form, kept between re-renders. */
const errors = new Map<string, string>();

function logForm(book: Book, ctx: PanelContext): HTMLElement {
  const pagesId = `pages-${book.id}`;
  const minutesId = `minutes-${book.id}`;
  const errorId = `pages-error-${book.id}`;
  const error = errors.get(book.id);
  const pages = el('input', {
    id: pagesId,
    class: 'field__input field__input--short',
    type: 'number',
    inputmode: 'numeric',
    min: 1,
    max: pagesLeft(book),
    required: true,
    'data-key': pagesId,
    'aria-invalid': error ? 'true' : null,
    'aria-describedby': error ? errorId : null,
  });
  const minutes = el('input', {
    id: minutesId,
    class: 'field__input field__input--short',
    type: 'number',
    inputmode: 'numeric',
    min: 0,
    max: MAX_MINUTES_IN_FORM,
    'data-key': minutesId,
  });
  const form = el(
    'form',
    { class: 'log-form', novalidate: true },
    el(
      'div',
      { class: 'field' },
      el('label', { for: pagesId, class: 'field__label' }, 'Pages read'),
      pages,
    ),
    el(
      'div',
      { class: 'field' },
      el(
        'label',
        { for: minutesId, class: 'field__label' },
        'Minutes ',
        el('span', { class: 'field__optional' }, '(optional)'),
      ),
      minutes,
    ),
    el(
      'button',
      { type: 'submit', class: 'btn btn--primary', 'data-key': `log-${book.id}` },
      'Log pages',
    ),
    fieldError(errorId, error),
  );

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const count = Number(pages.value);
    const left = pagesLeft(book);
    const mins = Number(minutes.value || 0);
    if (!Number.isInteger(count) || count < 1 || count > left) {
      errors.set(book.id, `Enter a whole number from 1 to ${left}.`);
      ctx.refresh();
      return;
    }
    if (!Number.isInteger(mins) || mins < 0 || mins > MAX_MINUTES_IN_FORM) {
      errors.set(book.id, `Minutes must be a whole number from 0 to ${MAX_MINUTES_IN_FORM}.`);
      ctx.refresh();
      return;
    }
    errors.delete(book.id);
    const finishing = count === left;
    ctx.dispatch({
      type: 'pages/logged',
      entryId: ctx.newId(),
      bookId: book.id,
      pages: count,
      minutes: mins,
      date: dayKey(ctx.now()),
    });
    ctx.toaster.show(
      finishing
        ? `You finished ${book.title}! Its spine is waiting in Bookshelf Hall.`
        : `Logged ${plural(count, 'page')} of ${book.title}.`,
      'success',
    );
  });
  return form;
}

function readingCard(book: Book, state: GameState, ctx: PanelContext): HTMLElement {
  const finish = el(
    'button',
    { type: 'button', class: 'btn', 'data-key': `finish-${book.id}` },
    'I finished it',
  );
  finish.addEventListener('click', () => {
    ctx.dispatch({ type: 'books/finished', id: book.id, date: dayKey(ctx.now()) });
    ctx.toaster.show(
      `You finished ${book.title}! Its spine is waiting in Bookshelf Hall.`,
      'success',
    );
  });
  return el(
    'article',
    { class: 'book-card', 'aria-labelledby': `title-${book.id}` },
    bookCover(book),
    el(
      'div',
      { class: 'book-card__body' },
      el('h4', { id: `title-${book.id}`, class: 'book-card__title' }, book.title),
      el('p', { class: 'book-card__author' }, book.author),
      progressBar(book),
      logForm(book, ctx),
      el('div', { class: 'btn-row' }, finish),
      notesSection(book, state, ctx),
    ),
  );
}

function startReading(state: GameState, ctx: PanelContext): HTMLElement {
  const wants = state.books.filter((b) => b.status === 'want');
  if (!wants.length) {
    return emptyState('Your desk is empty. Add a book in the Library, then come back to start it.');
  }
  const select = el(
    'select',
    { id: 'start-book', class: 'field__input', 'data-key': 'start-book' },
    ...wants.map((b) => el('option', { value: b.id }, `${b.title} · ${b.author}`)),
  );
  const form = el(
    'form',
    { class: 'start-form' },
    el('p', { class: 'empty' }, 'Nothing open on your desk. Pick the next book from your list:'),
    el(
      'div',
      { class: 'field' },
      el('label', { for: 'start-book', class: 'field__label' }, 'Book'),
      select,
    ),
    el(
      'button',
      { type: 'submit', class: 'btn btn--primary', 'data-key': 'start-submit' },
      'Start reading',
    ),
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    ctx.dispatch({ type: 'books/started', id: select.value });
  });
  return form;
}

function today(state: GameState, now: Date): HTMLElement {
  const todayKey = dayKey(now);
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 6);
  const weekKey = dayKey(weekAgo);
  const pagesToday = state.readingLog
    .filter((e) => e.date === todayKey)
    .reduce((s, e) => s + e.pages, 0);
  const pagesWeek = state.readingLog
    .filter((e) => e.date >= weekKey)
    .reduce((s, e) => s + e.pages, 0);
  return el(
    'dl',
    { class: 'stats-row' },
    el('div', {}, el('dt', {}, 'Today'), el('dd', {}, plural(pagesToday, 'page'))),
    el('div', {}, el('dt', {}, 'Last 7 days'), el('dd', {}, plural(pagesWeek, 'page'))),
  );
}

export const cabinDeskPanel: PanelDefinition = {
  title: 'My Cabin · Your desk',
  accent: 'var(--building-cabin)',
  building: 'cabin',
  render(root, state, ctx) {
    const reading = state.books.filter((b) => b.status === 'reading');
    root.append(
      section(
        'Currently reading',
        'reading-heading',
        ...(reading.length
          ? reading.map((b) => readingCard(b, state, ctx))
          : [startReading(state, ctx)]),
      ),
      section('Your reading', 'today-heading', today(state, ctx.now())),
    );
  },
};

import type { Book, GameState } from '../../core/types.js';
import { readableOn } from '../contrast.js';
import { el } from '../dom.js';
import { formatDay, plural } from '../format.js';
import type { PanelContext, PanelDefinition } from './panel-host.js';
import { notesSection } from './notes.js';
import { bookCover, emptyState, section } from './widgets.js';

const BOOKS_PER_SHELF = 10;
const ui = { selectedId: null as string | null };

/** Thicker books get taller spines, within limits so every title fits. */
const spineHeight = (book: Book) => Math.round(100 + Math.min(book.totalPages, 600) / 8);

function spine(book: Book, ctx: PanelContext): HTMLElement {
  const selected = ui.selectedId === book.id;
  const button = el(
    'button',
    {
      type: 'button',
      class: 'spine',
      style: `--cover: ${book.color}; --cover-ink: ${readableOn(book.color)}; --spine-h: ${spineHeight(book)}px`,
      'aria-pressed': String(selected),
      'aria-label': `${book.title} by ${book.author}, finished ${formatDay(book.finishedAt)}`,
      'data-key': `spine-${book.id}`,
    },
    el('span', { class: 'spine__title', 'aria-hidden': 'true' }, book.title),
    book.rating
      ? el('span', { class: 'spine__stars', 'aria-hidden': 'true' }, '★'.repeat(book.rating))
      : null,
  );
  button.addEventListener('click', () => {
    ui.selectedId = selected ? null : book.id;
    ctx.refresh();
  });
  return button;
}

function shelves(books: Book[], ctx: PanelContext): HTMLElement {
  const rows: HTMLElement[] = [];
  for (let i = 0; i < books.length; i += BOOKS_PER_SHELF) {
    rows.push(
      el(
        'div',
        { class: 'shelf' },
        ...books.slice(i, i + BOOKS_PER_SHELF).map((b) => spine(b, ctx)),
      ),
    );
  }
  return el('div', { class: 'shelves', role: 'group', 'aria-label': 'Finished books' }, ...rows);
}

function ratingField(book: Book, ctx: PanelContext): HTMLElement {
  const options = [0, 1, 2, 3, 4, 5].map((value) => {
    const radio = el('input', {
      type: 'radio',
      name: `rating-${book.id}`,
      value,
      class: 'star__input',
      checked: (book.rating ?? 0) === value,
      'data-key': `rating-${book.id}-${value}`,
    });
    radio.addEventListener('change', () =>
      ctx.dispatch({ type: 'books/rated', id: book.id, rating: value || null }),
    );
    return el(
      'label',
      { class: value ? 'star' : 'star star--none' },
      radio,
      el('span', { class: 'star__icon', 'aria-hidden': 'true' }, value ? '★' : '–'),
      el('span', { class: 'visually-hidden' }, value ? plural(value, 'star') : 'No rating'),
    );
  });
  return el(
    'fieldset',
    { class: 'rating', style: `--rating: ${book.rating ?? 0}` },
    el('legend', { class: 'field__label' }, 'Your rating'),
    el('div', { class: 'rating__stars' }, ...options),
  );
}

function details(book: Book, state: GameState, ctx: PanelContext): HTMLElement {
  return el(
    'article',
    { class: 'book-card book-card--details', 'aria-labelledby': `shelf-title-${book.id}` },
    bookCover(book),
    el(
      'div',
      { class: 'book-card__body' },
      el('h4', { id: `shelf-title-${book.id}`, class: 'book-card__title' }, book.title),
      el('p', { class: 'book-card__author' }, book.author),
      el(
        'dl',
        { class: 'facts' },
        el('div', {}, el('dt', {}, 'Added'), el('dd', {}, formatDay(book.addedAt))),
        el('div', {}, el('dt', {}, 'Finished'), el('dd', {}, formatDay(book.finishedAt))),
        el('div', {}, el('dt', {}, 'Length'), el('dd', {}, plural(book.totalPages, 'page'))),
      ),
      ratingField(book, ctx),
      notesSection(book, state, ctx, true),
    ),
  );
}

export const bookshelfPanel: PanelDefinition = {
  title: 'Bookshelf Hall',
  accent: 'var(--building-bookshelf)',
  building: 'bookshelf',
  render(root, state: GameState, ctx) {
    const finished = state.books
      .filter((b) => b.status === 'finished')
      .sort((a, b) => (a.finishedAt ?? '').localeCompare(b.finishedAt ?? ''));
    const selected = finished.find((b) => b.id === ui.selectedId) ?? null;
    root.append(
      section(
        `Finished books (${finished.length})`,
        'shelf-heading',
        finished.length
          ? shelves(finished, ctx)
          : emptyState(
              'No finished books yet. Every book you finish gets its own spine on these shelves.',
            ),
        finished.length && !selected
          ? el('p', { class: 'field__help' }, 'Choose a spine to see its details and rating.')
          : null,
      ),
      selected ? details(selected, state, ctx) : el('span', { hidden: true }),
    );
  },
};

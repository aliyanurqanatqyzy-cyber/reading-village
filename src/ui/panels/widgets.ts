import { progressOf } from '../../core/rules/books.js';
import type { Book } from '../../core/types.js';
import { readableOn } from '../contrast.js';
import { el } from '../dom.js';

/** A small painted book cover: the cover colour with the title on it. */
export function bookCover(book: Book, size: 'sm' | 'md' = 'md'): HTMLElement {
  return el(
    'span',
    {
      class: `cover cover--${size}`,
      style: `--cover: ${book.color}; --cover-ink: ${readableOn(book.color)}`,
      'aria-hidden': 'true',
    },
    el('span', { class: 'cover__title' }, book.title),
  );
}

/** A labelled progress bar. The text says the same as the bar, for everyone. */
export function progressBar(book: Book): HTMLElement {
  const percent = Math.round(progressOf(book) * 100);
  const id = `progress-${book.id}`;
  return el(
    'div',
    { class: 'progress' },
    el('progress', { id, max: book.totalPages, value: book.currentPage, class: 'progress__bar' }),
    el(
      'label',
      { for: id, class: 'progress__text' },
      `Page ${book.currentPage} of ${book.totalPages} · ${percent}%`,
    ),
  );
}

/** One label and value pair inside a <dl>. */
export function fact(label: string, value: string | Node): HTMLElement {
  return el('div', {}, el('dt', {}, label), el('dd', {}, value));
}

export function fieldError(id: string, message: string | undefined): HTMLElement | null {
  return message ? el('p', { id, class: 'field__error' }, message) : null;
}

export function emptyState(text: string): HTMLElement {
  return el('p', { class: 'empty' }, text);
}

export function section(
  title: string,
  id: string,
  ...children: Array<Node | null | false>
): HTMLElement {
  return el(
    'section',
    { class: 'card', 'aria-labelledby': id },
    el('h3', { id, class: 'card__title' }, title),
    ...children,
  );
}

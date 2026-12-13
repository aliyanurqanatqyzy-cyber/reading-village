import {
  BOOK_STATUSES,
  COVER_COLORS,
  MAX_PAGES,
  createBook,
  dayKey,
  filterBooks,
  validateBookInput,
  type BookInput,
} from '../../core/rules/books.js';
import type { Book, BookStatus, GameState } from '../../core/types.js';
import { freeTextUrl } from '../../content/classics.js';
import { el } from '../dom.js';
import { plural } from '../format.js';
import type { PanelContext, PanelDefinition } from './panel-host.js';
import { bookCover, emptyState, fieldError, section } from './widgets.js';

type Draft = { title: string; author: string; pages: string; color: string; status: BookStatus };
type Errors = Partial<Record<keyof BookInput, string>>;

/** Panel-only state: it is not saved, it just survives re-renders. */
const ui = {
  query: '',
  filter: 'all' as BookStatus | 'all',
  draft: emptyDraft(),
  draftErrors: {} as Errors,
  editingId: null as string | null,
  edit: emptyDraft(),
  editErrors: {} as Errors,
  confirmDeleteId: null as string | null,
};

function emptyDraft(): Draft {
  return { title: '', author: '', pages: '', color: COVER_COLORS[0] ?? '#3D7BF0', status: 'want' };
}

const statusName = (status: BookStatus) =>
  BOOK_STATUSES.find((s) => s.id === status)?.name ?? status;

/** The shared fields of the add and edit forms. */
function bookFields(
  prefix: string,
  draft: Draft,
  errors: Errors,
  withStatus: boolean,
): HTMLElement[] {
  const input = (
    field: 'title' | 'author' | 'pages',
    label: string,
    attrs: Record<string, string | number>,
  ) => {
    const id = `${prefix}-${field}`;
    const errorKey = field === 'pages' ? 'totalPages' : field;
    const error = errors[errorKey];
    const control = el('input', {
      id,
      class: 'field__input',
      value: draft[field],
      'data-key': id,
      'aria-invalid': error ? 'true' : null,
      'aria-describedby': error ? `${id}-error` : null,
      ...attrs,
    });
    control.addEventListener('input', () => {
      draft[field] = control.value;
    });
    return el(
      'div',
      { class: `field field--${field}` },
      el('label', { for: id, class: 'field__label' }, label),
      control,
      fieldError(`${id}-error`, error),
    );
  };

  const colors = el(
    'fieldset',
    { class: 'choice-group field--color' },
    el('legend', { class: 'field__label' }, 'Cover colour'),
    el(
      'div',
      { class: 'swatches-row' },
      ...COVER_COLORS.map((color, i) => {
        const radio = el('input', {
          type: 'radio',
          name: `${prefix}-color`,
          value: color,
          class: 'swatch__input',
          checked: color === draft.color,
          'data-key': `${prefix}-color-${i}`,
        });
        radio.addEventListener('change', () => {
          draft.color = color;
        });
        return el(
          'label',
          { class: 'swatch' },
          radio,
          el('span', { class: 'swatch__chip swatch__chip--sm', style: `--chip: ${color}` }),
          el('span', { class: 'visually-hidden' }, `Colour ${i + 1}`),
        );
      }),
    ),
  );

  const fields = [
    input('title', 'Title', { type: 'text', maxlength: 120, autocomplete: 'off' }),
    input('author', 'Author', { type: 'text', maxlength: 80, autocomplete: 'off' }),
    input('pages', 'Pages', { type: 'number', inputmode: 'numeric', min: 1, max: MAX_PAGES }),
    colors,
  ];

  if (withStatus) {
    const id = `${prefix}-status`;
    const select = el(
      'select',
      { id, class: 'field__input', 'data-key': id },
      ...BOOK_STATUSES.map((s) =>
        el('option', { value: s.id, selected: s.id === draft.status }, s.name),
      ),
    );
    select.addEventListener('change', () => {
      draft.status = select.value as BookStatus;
    });
    fields.push(
      el(
        'div',
        { class: 'field' },
        el('label', { for: id, class: 'field__label' }, 'Status'),
        select,
      ),
    );
  }
  return fields;
}

const toInput = (draft: Draft): Partial<BookInput> => ({
  title: draft.title,
  author: draft.author,
  totalPages: Number(draft.pages),
  color: draft.color,
  status: draft.status,
});

function addForm(ctx: PanelContext): HTMLElement {
  const form = el(
    'form',
    { class: 'book-form', novalidate: true },
    ...bookFields('add', ui.draft, ui.draftErrors, false),
    el(
      'div',
      { class: 'btn-row' },
      el(
        'button',
        { type: 'submit', class: 'btn btn--primary', 'data-key': 'add-submit' },
        'Add to my list',
      ),
    ),
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = toInput(ui.draft);
    ui.draftErrors = validateBookInput(input);
    if (Object.keys(ui.draftErrors).length) {
      ctx.refresh();
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    const book = createBook(input as BookInput, ctx.newId(), ctx.now());
    ui.draft = emptyDraft();
    ctx.dispatch({ type: 'books/added', books: [book] });
    ctx.toaster.show(`${book.title} is on your list.`, 'success');
  });
  return form;
}

function editForm(book: Book, ctx: PanelContext): HTMLElement {
  const save = el(
    'button',
    { type: 'submit', class: 'btn btn--primary', 'data-key': `save-${book.id}` },
    'Save changes',
  );
  const cancel = el(
    'button',
    { type: 'button', class: 'btn', 'data-key': `cancel-${book.id}` },
    'Cancel',
  );
  const form = el(
    'form',
    { class: 'book-form book-form--edit', novalidate: true, 'aria-label': `Edit ${book.title}` },
    ...bookFields(`edit-${book.id}`, ui.edit, ui.editErrors, true),
    el('div', { class: 'btn-row' }, save, cancel),
  );
  cancel.addEventListener('click', () => {
    ui.editingId = null;
    ctx.refresh();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = toInput(ui.edit);
    ui.editErrors = validateBookInput(input);
    if (Object.keys(ui.editErrors).length) {
      ctx.refresh();
      return;
    }
    ui.editingId = null;
    ctx.dispatch({
      type: 'books/updated',
      id: book.id,
      date: dayKey(ctx.now()),
      changes: {
        title: ui.edit.title.trim(),
        author: ui.edit.author.trim(),
        totalPages: Number(ui.edit.pages),
        color: ui.edit.color,
        status: ui.edit.status,
      },
    });
  });
  return form;
}

function bookRow(book: Book, ctx: PanelContext): HTMLElement {
  if (ui.editingId === book.id)
    return el('li', { class: 'book-row book-row--editing' }, editForm(book, ctx));

  const actions: HTMLElement[] = [];
  if (book.status === 'want') {
    const start = el(
      'button',
      { type: 'button', class: 'btn', 'data-key': `start-${book.id}` },
      'Start reading',
    );
    start.addEventListener('click', () => {
      ctx.dispatch({ type: 'books/started', id: book.id });
      ctx.toaster.show(`${book.title} is on your desk in My Cabin.`, 'success');
    });
    actions.push(start);
  }
  const edit = el(
    'button',
    { type: 'button', class: 'btn', 'data-key': `edit-${book.id}` },
    'Edit',
  );
  edit.addEventListener('click', () => {
    ui.editingId = book.id;
    ui.confirmDeleteId = null;
    ui.editErrors = {};
    ui.edit = {
      title: book.title,
      author: book.author,
      pages: String(book.totalPages),
      color: book.color,
      status: book.status,
    };
    ctx.refresh();
    document.getElementById(`edit-${book.id}-title`)?.focus();
  });
  actions.push(edit);

  if (ui.confirmDeleteId === book.id) {
    const yes = el(
      'button',
      { type: 'button', class: 'btn btn--danger', 'data-key': `delete-yes-${book.id}` },
      'Delete',
    );
    const no = el(
      'button',
      { type: 'button', class: 'btn', 'data-key': `delete-no-${book.id}` },
      'Keep',
    );
    yes.addEventListener('click', () => {
      ui.confirmDeleteId = null;
      ctx.dispatch({ type: 'books/removed', id: book.id });
      ctx.toaster.show(`${book.title} was removed.`);
      document.getElementById('library-search')?.focus();
    });
    no.addEventListener('click', () => {
      ui.confirmDeleteId = null;
      ctx.refresh();
    });
    actions.push(
      el(
        'span',
        { class: 'confirm-inline', role: 'group', 'aria-label': `Delete ${book.title}?` },
        el('span', {}, 'Delete this book and its reading log?'),
        yes,
        no,
      ),
    );
  } else {
    const remove = el(
      'button',
      { type: 'button', class: 'btn btn--danger', 'data-key': `delete-${book.id}` },
      'Delete',
    );
    remove.addEventListener('click', () => {
      ui.confirmDeleteId = book.id;
      ctx.refresh();
      document.querySelector<HTMLElement>(`[data-key="delete-no-${book.id}"]`)?.focus();
    });
    actions.push(remove);
  }

  return el(
    'li',
    { class: 'book-row' },
    bookCover(book, 'sm'),
    el(
      'div',
      { class: 'book-row__info' },
      el('p', { class: 'book-row__title' }, book.title),
      el('p', { class: 'book-row__meta' }, `${book.author} · ${plural(book.totalPages, 'page')}`),
      el('span', { class: `badge badge--${book.status}` }, statusName(book.status)),
      freeLink(book),
    ),
    el('div', { class: 'btn-row book-row__actions' }, ...actions),
  );
}

/** Level-up classics link to their free text on Project Gutenberg. */
function freeLink(book: Book): HTMLElement | null {
  const url = freeTextUrl(book.id);
  if (!url) return null;
  return el(
    'a',
    { class: 'book-row__link', href: url, target: '_blank', rel: 'noopener noreferrer' },
    'Read it free on Project Gutenberg',
    el('span', { class: 'visually-hidden' }, ' (opens in a new tab)'),
  );
}

function listSection(state: GameState, ctx: PanelContext): HTMLElement {
  const search = el('input', {
    id: 'library-search',
    class: 'field__input',
    type: 'search',
    value: ui.query,
    placeholder: 'Title or author',
    'data-key': 'library-search',
  });
  search.addEventListener('input', () => {
    ui.query = search.value;
    ctx.refresh();
  });

  const filter = el(
    'select',
    { id: 'library-filter', class: 'field__input', 'data-key': 'library-filter' },
    el('option', { value: 'all', selected: ui.filter === 'all' }, 'All books'),
    ...BOOK_STATUSES.map((s) =>
      el('option', { value: s.id, selected: s.id === ui.filter }, s.name),
    ),
  );
  filter.addEventListener('change', () => {
    ui.filter = filter.value as BookStatus | 'all';
    ctx.refresh();
  });

  const books = filterBooks(state.books, ui.query, ui.filter);
  const total = state.books.length;
  return section(
    'Your books',
    'books-heading',
    el(
      'div',
      { class: 'toolbar-row', role: 'search' },
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'library-search', class: 'field__label' }, 'Search'),
        search,
      ),
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'library-filter', class: 'field__label' }, 'Show'),
        filter,
      ),
    ),
    el(
      'p',
      { class: 'result-count', role: 'status' },
      `Showing ${books.length} of ${plural(total, 'book')}`,
    ),
    books.length
      ? el('ul', { class: 'book-list' }, ...books.map((b) => bookRow(b, ctx)))
      : emptyState(
          total
            ? 'No books match. Try another word or show all books.'
            : 'Your list is empty. Add the first book above.',
        ),
  );
}

export const libraryPanel: PanelDefinition = {
  title: 'Library · Reading list',
  accent: 'var(--building-library)',
  building: 'library',
  render(root, state, ctx) {
    root.append(section('Add a book', 'add-heading', addForm(ctx)), listSection(state, ctx));
  },
};

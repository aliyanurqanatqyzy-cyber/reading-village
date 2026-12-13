import { dayKey } from '../../core/rules/books.js';
import { REWARDS } from '../../core/rules/xp.js';
import type { Book, GameState, Note, NoteKind } from '../../core/types.js';
import { MAX_NOTE_LENGTH } from '../../save/migrations.js';
import { el } from '../dom.js';
import { formatDay } from '../format.js';
import type { PanelContext } from './panel-host.js';
import { fieldError } from './widgets.js';

interface Draft {
  kind: NoteKind;
  text: string;
  chapter: string;
  page: string;
  error?: string;
}

/** Books whose notes section the player opened; it stays open across re-renders. */
const openSections = new Set<string>();

/** Unsaved notes, kept per book while panels re-render. */
const drafts = new Map<string, Draft>();
const draftFor = (bookId: string) => {
  let d = drafts.get(bookId);
  if (!d) drafts.set(bookId, (d = { kind: 'note', text: '', chapter: '', page: '' }));
  return d;
};

function noteItem(note: Note, ctx: PanelContext): HTMLElement {
  const remove = el(
    'button',
    {
      type: 'button',
      class: 'btn btn--small',
      'data-key': `remove-note-${note.id}`,
      'aria-label': `Delete this ${note.kind}`,
    },
    'Delete',
  );
  remove.addEventListener('click', () => ctx.dispatch({ type: 'notes/removed', id: note.id }));
  const where = [
    note.chapter ? `Chapter ${note.chapter}` : '',
    note.page ? `page ${note.page}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  return el(
    'li',
    { class: `note note--${note.kind}` },
    note.kind === 'quote'
      ? el('blockquote', { class: 'note__text' }, note.text)
      : el('p', { class: 'note__text' }, note.text),
    el(
      'p',
      { class: 'note__meta' },
      [note.kind === 'quote' ? 'Quote' : 'Note', where, formatDay(note.createdAt)]
        .filter(Boolean)
        .join(' · '),
    ),
    remove,
  );
}

function noteForm(book: Book, state: GameState, ctx: PanelContext): HTMLElement {
  const draft = draftFor(book.id);
  const id = (field: string) => `note-${field}-${book.id}`;

  const kinds = el(
    'fieldset',
    { class: 'choice-group note-kinds' },
    el('legend', { class: 'field__label' }, 'Type'),
    ...(['note', 'quote'] as const).map((kind) => {
      const radio = el('input', {
        type: 'radio',
        name: id('kind'),
        value: kind,
        checked: draft.kind === kind,
        'data-key': `${id('kind')}-${kind}`,
      });
      radio.addEventListener('change', () => {
        draft.kind = kind;
      });
      return el(
        'label',
        { class: 'note-kind' },
        radio,
        kind === 'note' ? ' My thought' : ' A quote I love',
      );
    }),
  );

  const text = el('textarea', {
    id: id('text'),
    class: 'field__input note-form__text',
    rows: 3,
    maxlength: MAX_NOTE_LENGTH,
    'data-key': id('text'),
    'aria-invalid': draft.error ? 'true' : null,
    'aria-describedby': draft.error ? id('error') : null,
  });
  text.value = draft.text;
  text.addEventListener('input', () => {
    draft.text = text.value;
  });

  const small = (
    field: 'chapter' | 'page',
    label: string,
    attrs: Record<string, string | number>,
  ) => {
    const input = el('input', {
      id: id(field),
      class: 'field__input field__input--short',
      value: draft[field],
      'data-key': id(field),
      ...attrs,
    });
    input.addEventListener('input', () => {
      draft[field] = input.value;
    });
    return el(
      'div',
      { class: 'field' },
      el(
        'label',
        { for: id(field), class: 'field__label' },
        label,
        el('span', { class: 'field__optional' }, ' (optional)'),
      ),
      input,
    );
  };

  const todayCount = state.notes.filter(
    (n) => dayKey(new Date(n.createdAt)) === dayKey(ctx.now()),
  ).length;
  const rewardLeft = todayCount < REWARDS.notesPerDay;

  const form = el(
    'form',
    { class: 'note-form', novalidate: true },
    kinds,
    el(
      'div',
      { class: 'field note-form__wide' },
      el('label', { for: id('text'), class: 'field__label' }, 'Your note'),
      text,
      fieldError(id('error'), draft.error),
    ),
    small('chapter', 'Chapter', { type: 'text', maxlength: 20, autocomplete: 'off' }),
    small('page', 'Page', { type: 'number', inputmode: 'numeric', min: 1, max: book.totalPages }),
    el(
      'div',
      { class: 'btn-row note-form__wide' },
      el(
        'button',
        { type: 'submit', class: 'btn btn--primary', 'data-key': id('save') },
        'Save note',
      ),
      el(
        'span',
        { class: 'field__help' },
        rewardLeft
          ? `+${REWARDS.note.xp} XP and +${REWARDS.note.coins} coins`
          : 'Daily note rewards used up; notes are still saved.',
      ),
    ),
  );

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = draft.text.trim();
    if (!value) {
      draft.error = 'Write a few words first.';
      ctx.refresh();
      document.getElementById(id('text'))?.focus();
      return;
    }
    const page = Number(draft.page);
    ctx.dispatch({
      type: 'notes/added',
      note: {
        id: ctx.newId(),
        bookId: book.id,
        kind: draft.kind,
        text: value.slice(0, MAX_NOTE_LENGTH),
        chapter: draft.chapter.trim().slice(0, 20) || null,
        page: Number.isInteger(page) && page > 0 ? Math.min(page, book.totalPages) : null,
        createdAt: ctx.now().toISOString(),
      },
    });
    drafts.delete(book.id);
    ctx.toaster.show(
      rewardLeft ? `Saved: +${REWARDS.note.xp} XP, +${REWARDS.note.coins} coins.` : 'Note saved.',
      'success',
    );
  });
  return form;
}

/** Notes and quotes for one book: the list, and a form to add one. */
export function notesSection(
  book: Book,
  state: GameState,
  ctx: PanelContext,
  open = false,
): HTMLElement {
  const notes = state.notes.filter((n) => n.bookId === book.id);
  const details = el(
    'details',
    { class: 'notes', open: open || notes.length > 0 || openSections.has(book.id) },
    el(
      'summary',
      { class: 'notes__summary', 'data-key': `notes-${book.id}` },
      `Notes and quotes (${notes.length})`,
    ),
    notes.length ? el('ul', { class: 'notes__list' }, ...notes.map((n) => noteItem(n, ctx))) : null,
    noteForm(book, state, ctx),
  );
  details.addEventListener('toggle', () => {
    if (details.open) openSections.add(book.id);
    else openSections.delete(book.id);
  });
  return details;
}

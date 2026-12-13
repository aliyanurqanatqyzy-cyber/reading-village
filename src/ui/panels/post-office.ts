import { DEFAULT_PAPER, MAX_LETTER_LENGTH, PAPER_STYLES } from '../../content/letters.js';
import type { GameState, Letter } from '../../core/types.js';
import { el } from '../dom.js';
import { formatDay } from '../format.js';
import type { PanelContext, PanelDefinition } from './panel-host.js';
import { section } from './widgets.js';

const draft = { bookId: '', paper: DEFAULT_PAPER, text: '', error: '' };
/** The letter being reread, or null to preview the draft. */
let reading: string | null = null;

function letterPaper(
  name: string,
  paper: string,
  text: string,
  bookTitle: string | null,
  date: string,
): HTMLElement {
  return el(
    'article',
    { class: `letter paper--${paper}`, 'aria-label': 'Letter preview' },
    el('p', { class: 'letter__date' }, date),
    el('p', { class: 'letter__greeting' }, 'Dear future me,'),
    bookTitle ? el('p', { class: 'letter__about' }, `About ${bookTitle}`) : null,
    el('p', { class: 'letter__text' }, text || 'Start writing, and your letter appears here.'),
    el('p', { class: 'letter__sign' }, `With love, ${name || 'me'}`),
  );
}

function form(state: GameState, ctx: PanelContext, preview: () => void): HTMLElement {
  const books = state.books.filter((b) => b.status !== 'want');
  const select = el(
    'select',
    { id: 'letter-book', class: 'field__input', 'data-key': 'letter-book' },
    el('option', { value: '' }, 'No book in particular'),
    ...books.map((b) => el('option', { value: b.id, selected: b.id === draft.bookId }, b.title)),
  );
  select.addEventListener('change', () => {
    draft.bookId = select.value;
    preview();
  });

  const papers = el(
    'fieldset',
    { class: 'choice-group' },
    el('legend', { class: 'field__label' }, 'Paper'),
    el(
      'div',
      { class: 'paper-row' },
      ...PAPER_STYLES.map((p) => {
        const radio = el('input', {
          type: 'radio',
          name: 'paper',
          value: p.id,
          class: 'swatch__input',
          checked: p.id === draft.paper,
          'data-key': `paper-${p.id}`,
        });
        radio.addEventListener('change', () => {
          draft.paper = p.id;
          preview();
        });
        return el(
          'label',
          { class: 'paper-choice', title: p.name },
          radio,
          el('span', { class: `paper-chip paper--${p.id}` }),
          el('span', { class: 'visually-hidden' }, p.name),
        );
      }),
    ),
  );

  const text = el('textarea', {
    id: 'letter-text',
    class: 'field__input letter-form__text',
    rows: 8,
    maxlength: MAX_LETTER_LENGTH,
    'data-key': 'letter-text',
    'aria-invalid': draft.error ? 'true' : null,
    'aria-describedby': draft.error ? 'letter-error' : 'letter-help',
  });
  text.value = draft.text;
  text.addEventListener('input', () => {
    draft.text = text.value;
    draft.error = '';
    preview();
  });

  const save = el(
    'button',
    { type: 'submit', class: 'btn btn--primary', 'data-key': 'letter-save' },
    'Seal the letter',
  );
  const f = el(
    'form',
    { class: 'letter-form', novalidate: true },
    el(
      'div',
      { class: 'field' },
      el('label', { for: 'letter-book', class: 'field__label' }, 'Book'),
      select,
    ),
    papers,
    el(
      'div',
      { class: 'field' },
      el('label', { for: 'letter-text', class: 'field__label' }, 'Your letter'),
      text,
      el(
        'p',
        { id: 'letter-help', class: 'field__help' },
        'What do you want to remember about this book, or about yourself right now?',
      ),
      draft.error ? el('p', { id: 'letter-error', class: 'field__error' }, draft.error) : null,
    ),
    save,
  );
  f.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!draft.text.trim()) {
      draft.error = 'Write a few words before sealing the letter.';
      ctx.refresh();
      return;
    }
    const letter: Letter = {
      id: ctx.newId(),
      bookId: draft.bookId || null,
      paper: draft.paper,
      text: draft.text.trim().slice(0, MAX_LETTER_LENGTH),
      createdAt: ctx.now().toISOString(),
    };
    ctx.dispatch({ type: 'letters/written', letter });
    draft.text = '';
    reading = null;
    ctx.toaster.show('Letter sealed. You can read it again below.', 'success');
  });
  return f;
}

export const postOfficePanel: PanelDefinition = {
  title: 'Post Office · Letters to future you',
  accent: 'var(--building-post-office)',
  building: 'post-office',
  render(root, state, ctx) {
    const title = (id: string | null) => state.books.find((b) => b.id === id)?.title ?? null;
    const previewBox = el('div', { class: 'letter-preview', 'aria-live': 'polite' });
    const showPreview = () => {
      const old = state.letters.find((l) => l.id === reading);
      previewBox.replaceChildren(
        old
          ? letterPaper(
              state.profile.name,
              old.paper,
              old.text,
              title(old.bookId),
              formatDay(old.createdAt),
            )
          : letterPaper(
              state.profile.name,
              draft.paper,
              draft.text,
              title(draft.bookId || null),
              formatDay(ctx.now().toISOString()),
            ),
      );
    };
    showPreview();

    const writer = el(
      'div',
      { class: 'letter-layout' },
      form(state, ctx, () => {
        reading = null;
        showPreview();
      }),
      previewBox,
    );

    const archive = state.letters
      .slice()
      .reverse()
      .map((letter) => {
        const open = el(
          'button',
          { type: 'button', class: 'btn btn--small', 'data-key': `read-${letter.id}` },
          'Read again',
        );
        open.addEventListener('click', () => {
          reading = letter.id;
          showPreview();
          previewBox.scrollIntoView({ block: 'nearest' });
        });
        const remove = el(
          'button',
          {
            type: 'button',
            class: 'btn btn--small btn--danger',
            'data-key': `remove-${letter.id}`,
          },
          'Delete',
        );
        remove.addEventListener('click', () => {
          if (reading === letter.id) reading = null;
          ctx.dispatch({ type: 'letters/removed', id: letter.id });
        });
        return el(
          'li',
          { class: 'book-row' },
          el('span', { class: `paper-chip paper--${letter.paper}`, 'aria-hidden': 'true' }),
          el(
            'div',
            { class: 'book-row__info' },
            el('p', { class: 'book-row__title' }, formatDay(letter.createdAt)),
            el('p', { class: 'book-row__meta' }, title(letter.bookId) ?? 'A letter about life'),
          ),
          el('div', { class: 'btn-row' }, open, remove),
        );
      });

    root.append(
      section('Write a letter', 'letter-heading', writer),
      section(
        `Your letters (${state.letters.length})`,
        'letters-heading',
        archive.length
          ? el('ul', { class: 'book-list' }, ...archive)
          : el('p', { class: 'empty' }, 'No letters yet. Your first one will wait here.'),
      ),
    );
  },
};

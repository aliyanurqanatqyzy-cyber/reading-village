import { dayKey } from '../../core/rules/books.js';
import type { GameState } from '../../core/types.js';
import { el } from '../dom.js';
import { plural } from '../format.js';
import type { PanelContext, PanelDefinition } from './panel-host.js';
import { emptyState, section } from './widgets.js';

/**
 * The reading timer keeps running while the panel is closed,
 * so you can start it, read, and come back.
 */
const timer = {
  bookId: '' as string,
  startedAt: null as number | null,
  /** Milliseconds counted before the last pause. */
  banked: 0,
  finishing: false,
  error: '' as string,
};
let tick = 0;

const elapsedMs = () => timer.banked + (timer.startedAt ? Date.now() - timer.startedAt : 0);
const running = () => timer.startedAt !== null;

function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

function resetTimer() {
  timer.startedAt = null;
  timer.banked = 0;
  timer.finishing = false;
  timer.error = '';
}

function finishForm(state: GameState, ctx: PanelContext): HTMLElement {
  const book = state.books.find((b) => b.id === timer.bookId);
  const minutes = Math.max(1, Math.round(elapsedMs() / 60000));
  const left = book ? book.totalPages - book.currentPage : 0;
  const pages = el('input', {
    id: 'timer-pages',
    class: 'field__input field__input--short',
    type: 'number',
    inputmode: 'numeric',
    min: 0,
    max: left,
    'data-key': 'timer-pages',
    'aria-invalid': timer.error ? 'true' : null,
    'aria-describedby': timer.error ? 'timer-error' : null,
  });
  const save = el(
    'button',
    { type: 'submit', class: 'btn btn--primary', 'data-key': 'timer-save' },
    `Save ${plural(minutes, 'minute')}`,
  );
  const cancel = el(
    'button',
    { type: 'button', class: 'btn', 'data-key': 'timer-back' },
    'Keep timing',
  );
  const form = el(
    'form',
    { class: 'log-form', novalidate: true },
    el(
      'div',
      { class: 'field' },
      el(
        'label',
        { for: 'timer-pages', class: 'field__label' },
        `Pages read in ${book?.title ?? 'your book'}`,
      ),
      pages,
    ),
    save,
    cancel,
    timer.error ? el('p', { id: 'timer-error', class: 'field__error' }, timer.error) : null,
  );
  cancel.addEventListener('click', () => {
    timer.finishing = false;
    ctx.refresh();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const count = Number(pages.value || 0);
    if (!Number.isInteger(count) || count < 0 || count > left) {
      timer.error = `Enter a whole number from 0 to ${left}.`;
      ctx.refresh();
      return;
    }
    ctx.dispatch({
      type: 'pages/logged',
      entryId: ctx.newId(),
      bookId: timer.bookId,
      pages: count,
      minutes,
      date: dayKey(ctx.now()),
    });
    ctx.toaster.show(
      `Saved ${plural(minutes, 'minute')} and ${plural(count, 'page')}. Lovely session!`,
      'success',
    );
    resetTimer();
    ctx.refresh();
  });
  return form;
}

export const clockTowerPanel: PanelDefinition = {
  title: 'Clock Tower · Reading timer',
  accent: 'var(--building-clock-tower)',
  building: 'clock-tower',
  cleanup: () => clearInterval(tick),
  render(root, state, ctx) {
    clearInterval(tick);
    const reading = state.books.filter((b) => b.status === 'reading');
    if (!reading.length) {
      root.append(
        section(
          'Reading timer',
          'timer-heading',
          emptyState('Start a book at your desk first, then time your reading here.'),
        ),
      );
      return;
    }
    // If the timed book left the desk (finished, deleted, edited), stop instead of
    // quietly moving the minutes to another book
    let notice: string | null = null;
    if (!reading.some((b) => b.id === timer.bookId)) {
      if (running() || timer.banked > 0) {
        const title = state.books.find((b) => b.id === timer.bookId)?.title ?? 'That book';
        notice = `${title} is no longer on your desk, so the timer was reset.`;
        resetTimer();
      }
      timer.bookId = reading[0]?.id ?? '';
    }

    const display = el(
      'p',
      { class: 'timer__clock', role: 'timer', 'aria-live': 'off' },
      clock(elapsedMs()),
    );
    // Only the visible clock ticks; nothing else is re-rendered every second
    if (running())
      tick = window.setInterval(() => (display.textContent = clock(elapsedMs())), 1000);

    const select = el(
      'select',
      {
        id: 'timer-book',
        class: 'field__input',
        disabled: running() || timer.banked > 0,
        'data-key': 'timer-book',
      },
      ...reading.map((b) =>
        el('option', { value: b.id, selected: b.id === timer.bookId }, b.title),
      ),
    );
    select.addEventListener('change', () => {
      timer.bookId = select.value;
    });

    const buttons: HTMLElement[] = [];
    const button = (label: string, key: string, primary: boolean, onClick: () => void) => {
      const b = el(
        'button',
        { type: 'button', class: primary ? 'btn btn--primary' : 'btn', 'data-key': key },
        label,
      );
      b.addEventListener('click', onClick);
      buttons.push(b);
    };
    if (!timer.finishing) {
      if (running()) {
        button('Pause', 'timer-toggle', true, () => {
          timer.banked = elapsedMs();
          timer.startedAt = null;
          ctx.refresh();
        });
      } else {
        button(timer.banked ? 'Resume' : 'Start reading', 'timer-toggle', true, () => {
          timer.startedAt = Date.now();
          ctx.refresh();
        });
      }
      // Shown from the moment the timer starts (the clock may still say 00:00)
      if (running() || timer.banked > 0) {
        button('Finish', 'timer-finish', false, () => {
          timer.banked = elapsedMs();
          timer.startedAt = null;
          timer.finishing = true;
          ctx.refresh();
          document.getElementById('timer-pages')?.focus();
        });
        button('Reset', 'timer-reset', false, () => {
          resetTimer();
          ctx.refresh();
        });
      }
    }

    root.append(
      section(
        'Reading timer',
        'timer-heading',
        el(
          'div',
          { class: 'field' },
          el('label', { for: 'timer-book', class: 'field__label' }, 'Book'),
          select,
        ),
        notice ? el('p', { class: 'confirm', role: 'status' }, notice) : null,
        display,
        el(
          'p',
          { class: 'visually-hidden', role: 'status' },
          running() ? 'Timer running' : timer.banked ? 'Timer paused' : 'Timer stopped',
        ),
        timer.finishing ? finishForm(state, ctx) : el('div', { class: 'btn-row' }, ...buttons),
        el(
          'p',
          { class: 'field__help' },
          'The timer keeps going while you walk around the village.',
        ),
      ),
    );
  },
};

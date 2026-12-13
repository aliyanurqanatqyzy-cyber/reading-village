import { el, focusableIn } from './dom.js';

export interface ModalOptions {
  id: string;
  title: string;
  /** Colour of the patterned header, usually a building colour token. */
  accent?: string;
  onOpen?: () => void;
  onClose?: () => void;
}

export interface Modal {
  readonly body: HTMLElement;
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  destroy(): void;
}

/**
 * Accessible modal built on <dialog>:
 * - showModal() makes the rest of the page inert and Esc closes it
 * - Tab and Shift+Tab are kept inside (focus trap)
 * - focus returns to the element that opened it
 */
export function createModal({ id, title, accent, onOpen, onClose }: ModalOptions): Modal {
  const titleId = `${id}-title`;
  const body = el('div', { class: 'modal__body' });
  const closeButton = el(
    'button',
    { type: 'button', class: 'modal__close', 'aria-label': 'Close' },
    '×',
  );
  const dialog = el(
    'dialog',
    { id, class: 'modal', 'aria-labelledby': titleId },
    el(
      'header',
      { class: 'modal__header' },
      el('h2', { id: titleId, class: 'modal__title' }, title),
      closeButton,
    ),
    body,
  );
  if (accent) dialog.style.setProperty('--modal-accent', accent);
  document.body.append(dialog);

  let opener: HTMLElement | null = null;

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Tab') return;
    const items = focusableIn(dialog);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // A click on the dimmed backdrop (the dialog element itself) closes the modal
  function onClick(event: MouseEvent) {
    if (event.target === dialog) dialog.close();
  }

  function onDialogClose() {
    onClose?.();
    opener?.focus();
    opener = null;
  }

  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', onKeyDown);
  dialog.addEventListener('click', onClick);
  dialog.addEventListener('close', onDialogClose);

  return {
    body,
    get isOpen() {
      return dialog.open;
    },
    open() {
      if (dialog.open) return;
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      onOpen?.();
      (focusableIn(body)[0] ?? closeButton).focus();
    },
    close() {
      if (dialog.open) dialog.close();
    },
    destroy() {
      dialog.removeEventListener('keydown', onKeyDown);
      dialog.removeEventListener('click', onClick);
      dialog.removeEventListener('close', onDialogClose);
      dialog.remove();
    },
  };
}

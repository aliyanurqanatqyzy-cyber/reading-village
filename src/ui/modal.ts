import { el, focusableIn } from './dom.js';

export interface ModalOptions {
  id: string;
  title: string;
  /** Colour of the patterned header, usually a building colour token. */
  accent?: string;
  /** Extra class for the dialog, for wider layouts. */
  className?: string;
  onOpen?: () => void;
  onClose?: () => void;
}

export interface Modal {
  readonly body: HTMLElement;
  readonly isOpen: boolean;
  /** Open the modal. With dismissible: false there is no close button, and Esc does nothing. */
  open(options?: { dismissible?: boolean }): void;
  setTitle(text: string): void;
  setAccent(color: string): void;
  close(): void;
  destroy(): void;
}

/**
 * Accessible modal built on <dialog>:
 * - showModal() makes the rest of the page inert and Esc closes it
 * - Tab and Shift+Tab are kept inside (focus trap)
 * - focus returns to the element that opened it
 */
export function createModal({
  id,
  title,
  accent,
  className,
  onOpen,
  onClose,
}: ModalOptions): Modal {
  const titleId = `${id}-title`;
  const body = el('div', { class: 'modal__body' });
  const closeButton = el(
    'button',
    { type: 'button', class: 'modal__close', 'aria-label': 'Close' },
    '×',
  );
  const heading = el('h2', { id: titleId, class: 'modal__title' }, title);
  const dialog = el(
    'dialog',
    { id, class: 'modal', 'aria-labelledby': titleId },
    el('header', { class: 'modal__header' }, heading, closeButton),
    body,
  );
  if (accent) dialog.style.setProperty('--modal-accent', accent);
  if (className) dialog.classList.add(className);
  let dismissible = true;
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
    if (event.target === dialog && dismissible) dialog.close();
  }

  // Esc fires "cancel" first; stopping it keeps a required modal open
  function onCancel(event: Event) {
    if (!dismissible) event.preventDefault();
  }

  function onDialogClose() {
    onClose?.();
    // Give focus back to what opened the modal; if that is gone, to the main area,
    // so the next Tab press starts from a sensible place
    if (opener?.isConnected && opener !== document.body) opener.focus();
    else focusMainArea();
    opener = null;
  }

  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', onKeyDown);
  dialog.addEventListener('click', onClick);
  dialog.addEventListener('close', onDialogClose);
  dialog.addEventListener('cancel', onCancel);

  return {
    body,
    get isOpen() {
      return dialog.open;
    },
    open(options = {}) {
      if (dialog.open) return;
      dismissible = options.dismissible ?? true;
      closeButton.hidden = !dismissible;
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      onOpen?.();
      (focusableIn(body)[0] ?? closeButton).focus();
    },
    close() {
      if (dialog.open) dialog.close();
    },
    setTitle(text) {
      heading.textContent = text;
    },
    setAccent(color) {
      dialog.style.setProperty('--modal-accent', color);
    },
    destroy() {
      dialog.removeEventListener('keydown', onKeyDown);
      dialog.removeEventListener('click', onClick);
      dialog.removeEventListener('close', onDialogClose);
      dialog.removeEventListener('cancel', onCancel);
      dialog.remove();
    },
  };
}

/** Moves focus to the page's main area (the game stage or the simple page's main). */
export function focusMainArea(): void {
  const main = document.querySelector<HTMLElement>('main');
  if (!main) return;
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  main.focus({ preventScroll: true });
}

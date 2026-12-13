import { el } from './dom.js';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toaster {
  show(message: string, tone?: ToastTone): void;
}

const VISIBLE_MS = 4500;
/** More than this and the oldest message makes room, so toasts never cover the game. */
const MAX_TOASTS = 3;

/** Short messages at the bottom of the screen, also read out by screen readers. */
export function createToaster(parent: HTMLElement = document.body): Toaster {
  const region = el('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  parent.append(region);

  return {
    show(message, tone = 'info') {
      const toast = el('p', { class: `toast toast--${tone}` }, message);
      region.append(toast);
      while (region.children.length > MAX_TOASTS) region.firstElementChild?.remove();
      setTimeout(() => toast.remove(), VISIBLE_MS);
    },
  };
}

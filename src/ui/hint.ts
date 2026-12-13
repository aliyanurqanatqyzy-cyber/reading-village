import { el } from './dom.js';

export interface Hint {
  show(text: string | null): void;
}

/** A small label at the bottom of the screen, for signs and (later) "Press E to enter". */
export function createHint(parent: HTMLElement): Hint {
  const label = el('p', { class: 'hint', role: 'status', 'aria-live': 'polite', hidden: true });
  parent.append(label);
  return {
    show(text) {
      label.hidden = !text;
      label.textContent = text ?? '';
    },
  };
}

import { EMOTES, type EmoteKind } from '../game/emotes.js';
import { el } from './dom.js';

export interface EmoteWheel {
  toggle(): void;
}

/** A small round menu: Q opens it, 1-4 or a click picks an emote, Esc closes it. */
export function createEmoteWheel(
  parent: HTMLElement,
  onPick: (kind: EmoteKind) => void,
  onOpenChange: (open: boolean) => void,
): EmoteWheel {
  const labels: Record<EmoteKind, string> = { wave: '👋', heart: '❤', book: '📖', sleepy: 'Zz' };
  const buttons = EMOTES.map((emote, i) => {
    const button = el(
      'button',
      { type: 'button', class: `emote-wheel__item emote-wheel__item--${i}` },
      el('span', { class: 'emote-wheel__icon', 'aria-hidden': 'true' }, labels[emote.kind]),
      el('span', {}, `${i + 1}. ${emote.name}`),
    );
    button.addEventListener('click', () => pick(emote.kind));
    return button;
  });
  const wheel = el(
    'div',
    { class: 'emote-wheel', role: 'group', 'aria-label': 'Emotes', hidden: true },
    ...buttons,
  );
  parent.append(wheel);

  let open = false;
  let opener: Element | null = null;

  function close() {
    if (!open) return;
    open = false;
    wheel.hidden = true;
    window.removeEventListener('keydown', onKey, true);
    onOpenChange(false);
    if (opener instanceof HTMLElement) opener.focus();
  }

  function pick(kind: EmoteKind) {
    close();
    onPick(kind);
  }

  function onKey(event: KeyboardEvent) {
    const index = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(event.code);
    if (index >= 0) {
      event.preventDefault();
      const emote = EMOTES[index];
      if (emote) pick(emote.kind);
    } else if (event.code === 'Escape' || event.code === 'KeyQ') {
      event.preventDefault();
      close();
    }
  }

  return {
    toggle() {
      if (open) {
        close();
        return;
      }
      open = true;
      opener = document.activeElement;
      wheel.hidden = false;
      onOpenChange(true);
      window.addEventListener('keydown', onKey, true);
      buttons[0]?.focus();
    },
  };
}

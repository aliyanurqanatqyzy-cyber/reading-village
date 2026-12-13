import { el } from './dom.js';
import { focusMainArea } from './modal.js';

export interface DialogueLine {
  speaker: string;
  text: string;
  /** Book and author for quotes. */
  source?: string;
}

export interface Dialogue {
  /**
   * Shows the lines one by one. If choices are given, they appear after the last line.
   * Resolves with the chosen index, or null if the player closed the dialogue.
   */
  say(lines: readonly DialogueLine[], choices?: readonly string[]): Promise<number | null>;
  readonly isOpen: boolean;
}

const CHARS_PER_SECOND = 45;
const ADVANCE_KEYS = new Set(['KeyE', 'Enter', 'Space']);

/** The talking box at the bottom of the screen. */
export function createDialogue(
  parent: HTMLElement,
  onOpenChange: (open: boolean) => void,
): Dialogue {
  const name = el('p', { class: 'dialogue__name', id: 'dialogue-name' });
  const typed = el('span', { 'aria-hidden': 'true' });
  // Screen readers get the whole line at once instead of letter by letter
  const spoken = el('span', { class: 'visually-hidden', 'aria-live': 'polite' });
  const source = el('p', { class: 'dialogue__source' });
  const next = el(
    'button',
    { type: 'button', class: 'dialogue__next' },
    'Continue',
    el('span', { 'aria-hidden': 'true' }, ' ▼'),
  );
  const choicesRow = el('div', { class: 'dialogue__choices' });
  const box = el(
    'section',
    { class: 'dialogue', role: 'dialog', 'aria-labelledby': 'dialogue-name', hidden: true },
    name,
    el('p', { class: 'dialogue__text' }, typed, spoken),
    source,
    el('div', { class: 'dialogue__actions' }, choicesRow, next),
  );
  parent.append(box);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let open = false;
  let timer = 0;
  let typing = false;
  let advance: (() => void) | null = null;
  let finish: ((value: number | null) => void) | null = null;

  function showLine(line: DialogueLine) {
    name.textContent = line.speaker;
    spoken.textContent = line.text;
    source.textContent = line.source ? `— ${line.source}` : '';
    source.hidden = !line.source;
    if (reducedMotion) {
      typed.textContent = line.text;
      return;
    }
    typing = true;
    typed.textContent = '';
    const started = performance.now();
    const tick = () => {
      const count = Math.floor(((performance.now() - started) / 1000) * CHARS_PER_SECOND);
      typed.textContent = line.text.slice(0, count);
      if (count < line.text.length) timer = window.setTimeout(tick, 16);
      else typing = false;
    };
    tick();
  }

  function skipTyping(): boolean {
    if (!typing) return false;
    clearTimeout(timer);
    typing = false;
    typed.textContent = spoken.textContent;
    return true;
  }

  function close(result: number | null) {
    clearTimeout(timer);
    box.hidden = true;
    open = false;
    window.removeEventListener('keydown', onKey, true);
    // The Continue button is hidden now; keep the keyboard on the page, not lost
    if (box.contains(document.activeElement)) focusMainArea();
    onOpenChange(false);
    finish?.(result);
    finish = null;
  }

  function onKey(event: KeyboardEvent) {
    if (event.code === 'Escape') {
      event.preventDefault();
      close(null);
      return;
    }
    // Let real buttons handle their own Enter and Space
    const onChoice = event.target instanceof HTMLButtonElement && choicesRow.contains(event.target);
    if (ADVANCE_KEYS.has(event.code) && !onChoice && !event.repeat) {
      event.preventDefault();
      event.stopPropagation();
      if (!skipTyping()) advance?.();
    }
  }

  next.addEventListener('click', () => {
    if (!skipTyping()) advance?.();
  });
  box.addEventListener('click', (event) => {
    if (event.target === box || event.target === typed || event.target === name) {
      if (!skipTyping()) advance?.();
    }
  });

  return {
    get isOpen() {
      return open;
    },
    say(lines, choices = []) {
      if (open) close(null);
      open = true;
      onOpenChange(true);
      box.hidden = false;
      // Capture phase, so the game never sees these keys while we talk
      window.addEventListener('keydown', onKey, true);

      return new Promise<number | null>((resolve) => {
        finish = resolve;
        let index = 0;
        const showChoices = () => {
          next.hidden = choices.length > 0;
          choicesRow.replaceChildren(
            ...choices.map((label, i) => {
              const button = el(
                'button',
                { type: 'button', class: i === 0 ? 'btn btn--primary' : 'btn' },
                label,
              );
              button.addEventListener('click', () => close(i));
              return button;
            }),
          );
          (choicesRow.querySelector('button') ?? next).focus();
        };
        advance = () => {
          index++;
          if (index < lines.length) {
            showLine(lines[index] as DialogueLine);
            if (index === lines.length - 1 && choices.length) showChoices();
          } else if (!choices.length) {
            close(null);
          }
        };
        choicesRow.replaceChildren();
        next.hidden = false;
        if (lines[0]) showLine(lines[0]);
        if (lines.length === 1 && choices.length) showChoices();
        else next.focus();
      });
    },
  };
}

import type { Direction, Point } from './types.js';

const MOVE_KEYS: Readonly<Record<string, Direction>> = Object.freeze({
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
});

const RUN_KEYS = new Set(['ShiftLeft', 'ShiftRight']);
const INTERACT_KEYS = new Set(['KeyE']);

/** True when the user is typing in a form field, so game keys must not react. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export interface Input {
  /** Direction the player wants to move, each axis -1, 0 or 1. The object is reused. */
  getMove(): Readonly<Point>;
  isRunning(): boolean;
  /** Called when the player presses E (interact). */
  onInteract(handler: () => void): void;
  setEnabled(value: boolean): void;
  destroy(): void;
}

/** Keyboard state for movement, and E to interact. More action keys come in later steps. */
export function createInput(target: Window = window): Input {
  const held = new Set<Direction>();
  const run = new Set<string>();
  const move: Point = { x: 0, y: 0 }; // reused every frame to avoid garbage
  let enabled = true;
  let interact: (() => void) | null = null;

  function onKeyDown(event: KeyboardEvent) {
    if (!enabled || isTypingTarget(event.target)) return;
    const direction = MOVE_KEYS[event.code];
    if (direction) {
      held.add(direction);
      event.preventDefault(); // stop arrow keys from scrolling the page
    } else if (RUN_KEYS.has(event.code)) {
      run.add(event.code);
    } else if (INTERACT_KEYS.has(event.code) && !event.repeat) {
      event.preventDefault();
      interact?.();
    }
  }

  function onKeyUp(event: KeyboardEvent) {
    const direction = MOVE_KEYS[event.code];
    if (direction) held.delete(direction);
    run.delete(event.code);
  }

  function clear() {
    held.clear();
    run.clear();
  }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', clear); // keys released in another window would otherwise "stick"

  return {
    getMove() {
      move.x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      move.y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      return move;
    },
    isRunning: () => run.size > 0,
    onInteract(handler) {
      interact = handler;
    },
    setEnabled(value) {
      enabled = value;
      if (!value) clear();
    },
    destroy() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', clear);
    },
  };
}

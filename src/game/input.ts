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
/** Single-press keys. More (M for the map, Q for emotes) come in later steps. */
export type InputAction = 'interact' | 'quests' | 'friends' | 'map' | 'emotes';
const ACTION_KEYS: Readonly<Record<string, InputAction>> = {
  KeyE: 'interact',
  KeyJ: 'quests',
  KeyF: 'friends',
  KeyM: 'map',
  KeyQ: 'emotes',
};

/** True when the user is typing in a form field, so game keys must not react. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export interface Input {
  /** Direction the player wants to move, each axis -1, 0 or 1. The object is reused. */
  getMove(): Readonly<Point>;
  isRunning(): boolean;
  /** Direction from the on-screen joystick, each axis -1 to 1. Keys win when both are used. */
  setVirtualMove(x: number, y: number): void;
  /** Called when the player presses an action key (E to interact, J for quests). */
  onAction(action: InputAction, handler: () => void): void;
  setEnabled(value: boolean): void;
  destroy(): void;
}

/** Keyboard state for movement, and E to interact. More action keys come in later steps. */
export function createInput(target: Window = window): Input {
  const held = new Set<Direction>();
  const run = new Set<string>();
  const move: Point = { x: 0, y: 0 }; // reused every frame to avoid garbage
  let enabled = true;
  const handlers = new Map<InputAction, () => void>();
  const virtual: Point = { x: 0, y: 0 };

  function onKeyDown(event: KeyboardEvent) {
    if (!enabled || isTypingTarget(event.target)) return;
    const direction = MOVE_KEYS[event.code];
    if (direction) {
      held.add(direction);
      event.preventDefault(); // stop arrow keys from scrolling the page
    } else if (RUN_KEYS.has(event.code)) {
      run.add(event.code);
    } else if (
      ACTION_KEYS[event.code] &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const handler = handlers.get(ACTION_KEYS[event.code] as InputAction);
      if (handler) {
        event.preventDefault();
        handler();
      }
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
      if (enabled && move.x === 0 && move.y === 0) {
        move.x = virtual.x;
        move.y = virtual.y;
      }
      return move;
    },
    isRunning: () => run.size > 0,
    setVirtualMove(x, y) {
      virtual.x = x;
      virtual.y = y;
    },
    onAction(action, handler) {
      handlers.set(action, handler);
    },
    setEnabled(value) {
      enabled = value;
      if (!value) {
        clear();
        virtual.x = 0;
        virtual.y = 0;
      }
    },
    destroy() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', clear);
    },
  };
}

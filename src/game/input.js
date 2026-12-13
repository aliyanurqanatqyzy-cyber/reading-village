const MOVE_KEYS = Object.freeze({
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

/** True when the user is typing in a form field, so game keys must not react. */
export function isTypingTarget(element) {
  if (!element) return false;
  return element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName);
}

/**
 * Keyboard state for movement. Action keys (E, M, Q, Esc) are added in later steps.
 * @param {Window} target
 */
export function createInput(target = window) {
  const held = new Set();
  const run = new Set();
  const move = { x: 0, y: 0 }; // reused every frame to avoid garbage
  let enabled = true;

  function onKeyDown(event) {
    if (!enabled || isTypingTarget(event.target)) return;
    const direction = MOVE_KEYS[event.code];
    if (direction) {
      held.add(direction);
      event.preventDefault(); // stop arrow keys from scrolling the page
    } else if (RUN_KEYS.has(event.code)) {
      run.add(event.code);
    }
  }

  function onKeyUp(event) {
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
    /** Direction the player wants to move, each axis -1, 0 or 1. */
    getMove() {
      move.x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      move.y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      return move;
    },
    isRunning: () => run.size > 0,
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

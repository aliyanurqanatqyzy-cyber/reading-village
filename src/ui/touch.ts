import { el } from './dom.js';

export interface TouchControls {
  readonly active: boolean;
}

/**
 * On phones and tablets: a joystick on the left to walk, and buttons on the right.
 * Shown when the main pointer is a finger (coarse), or after the first touch.
 */
export function createTouchControls(
  parent: HTMLElement,
  actions: {
    move(x: number, y: number): void;
    use(): void;
    quests(): void;
    map(): void;
  },
): TouchControls {
  const knob = el('span', { class: 'joystick__knob' });
  const pad = el('div', { class: 'joystick', 'aria-hidden': 'true' }, knob);
  const button = (label: string, onPress: () => void, cls = '') => {
    const b = el('button', { type: 'button', class: `touch-btn ${cls}` }, label);
    b.addEventListener('click', onPress);
    return b;
  };
  const buttons = el(
    'div',
    { class: 'touch-buttons' },
    button('Quests', actions.quests),
    button('Map', actions.map),
    button('Use', actions.use, 'touch-btn--use'),
  );
  const root = el('div', { class: 'touch', hidden: true }, pad, buttons);
  parent.append(root);

  let active = window.matchMedia('(pointer: coarse)').matches;
  const show = () => {
    active = true;
    root.hidden = false;
    document.body.classList.add('is-touch');
  };
  if (active) show();
  window.addEventListener('touchstart', show, { once: true, passive: true });

  // The joystick: drag from the centre; the further you drag, the more it leans
  const RADIUS = 40;
  let pointer: number | null = null;
  const moveKnob = (event: PointerEvent) => {
    const box = pad.getBoundingClientRect();
    let dx = event.clientX - (box.left + box.width / 2);
    let dy = event.clientY - (box.top + box.height / 2);
    const length = Math.hypot(dx, dy);
    if (length > RADIUS) {
      dx = (dx / length) * RADIUS;
      dy = (dy / length) * RADIUS;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    // A small dead zone in the middle stops drifting
    const strength = Math.hypot(dx, dy) / RADIUS;
    actions.move(strength < 0.2 ? 0 : dx / RADIUS, strength < 0.2 ? 0 : dy / RADIUS);
  };
  const release = () => {
    pointer = null;
    knob.style.transform = '';
    actions.move(0, 0);
  };
  pad.addEventListener('pointerdown', (event) => {
    pointer = event.pointerId;
    pad.setPointerCapture(event.pointerId);
    moveKnob(event);
  });
  pad.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointer) moveKnob(event);
  });
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);

  return {
    get active() {
      return active;
    },
  };
}

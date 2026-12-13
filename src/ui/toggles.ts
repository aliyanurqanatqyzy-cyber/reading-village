import type { GameStore } from '../core/game-store.js';
import { el } from './dom.js';

/** Sound on/off and day/night buttons in the toolbar. Both are saved in settings. */
export function createToggles(store: GameStore, mount: HTMLElement): { update(): void } {
  const sound = el(
    'button',
    { type: 'button', class: 'icon-btn', 'aria-pressed': 'false' },
    'Sound',
  );
  sound.addEventListener('click', () => {
    const on = !store.getState().settings.sound;
    store.dispatch({ type: 'settings/updated', changes: { sound: on } });
  });

  const day = el(
    'button',
    { type: 'button', class: 'icon-btn icon-btn--seg', 'aria-pressed': 'true' },
    '☀ Day',
  );
  const night = el(
    'button',
    { type: 'button', class: 'icon-btn icon-btn--seg', 'aria-pressed': 'false' },
    '☾ Night',
  );
  day.addEventListener('click', () =>
    store.dispatch({ type: 'settings/updated', changes: { theme: 'day' } }),
  );
  night.addEventListener('click', () =>
    store.dispatch({ type: 'settings/updated', changes: { theme: 'night' } }),
  );
  const time = el(
    'div',
    { class: 'segmented', role: 'group', 'aria-label': 'Time of day' },
    day,
    night,
  );

  mount.prepend(sound, time);

  function update() {
    const { settings } = store.getState();
    sound.setAttribute('aria-pressed', String(settings.sound));
    sound.textContent = settings.sound ? '♪ Sound on' : '♪ Sound off';
    day.setAttribute('aria-pressed', String(settings.theme === 'day'));
    night.setAttribute('aria-pressed', String(settings.theme === 'night'));
  }
  update();
  return { update };
}

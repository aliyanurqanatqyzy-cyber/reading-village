import type { GameStore } from '../core/game-store.js';
import type { SaveManager } from '../save/save-manager.js';
import { SaveError } from '../save/save-file.js';
import { el } from './dom.js';
import { createModal } from './modal.js';
import type { Toaster } from './toast.js';

export interface SettingsOptions {
  store: GameStore;
  saves: SaveManager;
  toaster: Toaster;
  /** Where the settings button goes. */
  mount: HTMLElement;
  onOpenChange: (open: boolean) => void;
  /** Called after an import or reset, when the game must restart with new data. */
  onGameReplaced: () => void;
  /** Opens the character creator to change name and look. */
  onEditCharacter: () => void;
  onAddDemo: () => void;
}

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export function createSettings({
  saves,
  toaster,
  mount,
  onOpenChange,
  onGameReplaced,
  onEditCharacter,
  onAddDemo,
  store,
}: SettingsOptions): void {
  const modal = createModal({
    id: 'settings',
    title: 'Settings',
    accent: 'var(--ink)',
    onOpen: () => {
      updateDemo();
      lastSaved.textContent = saves.lastSavedAt ? timeFormat.format(saves.lastSavedAt) : 'not yet';
      onOpenChange(true);
    },
    onClose: () => {
      onOpenChange(false);
      showConfirm(false);
    },
  });

  const lastSaved = el('span', {}, 'not yet');
  const fileInput = el('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'visually-hidden',
    tabindex: -1,
  });
  const exportButton = el('button', { type: 'button', class: 'btn' }, 'Export save');
  const importButton = el('button', { type: 'button', class: 'btn' }, 'Import save');
  const resetButton = el('button', { type: 'button', class: 'btn btn--danger' }, 'Start over');
  const confirmYes = el(
    'button',
    { type: 'button', class: 'btn btn--danger' },
    'Delete my progress',
  );
  const confirmNo = el('button', { type: 'button', class: 'btn' }, 'Keep playing');
  const confirmBox = el(
    'div',
    { class: 'confirm', role: 'group', 'aria-labelledby': 'confirm-text', hidden: true },
    el(
      'p',
      { id: 'confirm-text' },
      'This deletes your character, books and progress from this browser. Export a save first if you want to keep a copy.',
    ),
    el('div', { class: 'btn-row' }, confirmYes, confirmNo),
  );

  const editButton = el('button', { type: 'button', class: 'btn' }, 'Change character');
  editButton.addEventListener('click', () => {
    modal.close();
    onEditCharacter();
  });

  const demoText = el('p', { class: 'card__text' });
  const addDemo = el('button', { type: 'button', class: 'btn' }, 'Add demo books');
  const clearDemo = el('button', { type: 'button', class: 'btn btn--danger' }, 'Clear demo books');
  function updateDemo() {
    const count = store.getState().books.filter((b) => b.isDemo).length;
    demoText.textContent = count
      ? `There are ${count} demo books in your village. Clearing them keeps your own books.`
      : 'No demo books. Add a few classics to see how the village looks with a full library.';
    addDemo.hidden = count > 0;
    clearDemo.hidden = count === 0;
  }
  addDemo.addEventListener('click', () => {
    onAddDemo();
    updateDemo();
    toaster.show('Demo books added.', 'success');
    clearDemo.focus();
  });
  clearDemo.addEventListener('click', () => {
    store.dispatch({ type: 'books/demoCleared' });
    updateDemo();
    toaster.show('Demo books cleared. Your own books are still here.', 'success');
    addDemo.focus();
  });

  modal.body.append(
    el(
      'section',
      { class: 'card', 'aria-labelledby': 'demo-heading' },
      el('h3', { id: 'demo-heading', class: 'card__title' }, 'Demo books'),
      demoText,
      el('div', { class: 'btn-row' }, addDemo, clearDemo),
    ),
    el(
      'section',
      { class: 'card', 'aria-labelledby': 'character-heading' },
      el('h3', { id: 'character-heading', class: 'card__title' }, 'Your character'),
      el('p', { class: 'card__text' }, 'Change your name, look and colours.'),
      el('div', { class: 'btn-row' }, editButton),
    ),
    el(
      'section',
      { class: 'card', 'aria-labelledby': 'save-heading' },
      el('h3', { id: 'save-heading', class: 'card__title' }, 'Your save'),
      el(
        'p',
        { class: 'card__text' },
        'The game saves by itself in this browser. Last saved: ',
        lastSaved,
        '.',
      ),
      el(
        'p',
        { class: 'card__text' },
        'Export a file to move your village to another browser or keep a backup.',
      ),
      el('div', { class: 'btn-row' }, exportButton, importButton, resetButton),
      fileInput,
      confirmBox,
    ),
  );

  function showConfirm(visible: boolean) {
    confirmBox.hidden = !visible;
    resetButton.hidden = visible;
    if (visible) confirmNo.focus();
  }

  exportButton.addEventListener('click', () => {
    const blob = new Blob([saves.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = el('a', {
      href: url,
      download: `reading-village-${new Date().toISOString().slice(0, 10)}.json`,
    });
    link.click();
    URL.revokeObjectURL(url);
    toaster.show('Save exported.', 'success');
  });

  importButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = ''; // allow choosing the same file again
    if (!file) return;
    try {
      await saves.importJson(await file.text());
      toaster.show('Save imported.', 'success');
      onGameReplaced();
    } catch (error) {
      toaster.show(
        error instanceof SaveError ? error.message : 'The save could not be imported.',
        'error',
      );
    }
  });

  resetButton.addEventListener('click', () => showConfirm(true));
  confirmNo.addEventListener('click', () => {
    showConfirm(false);
    resetButton.focus();
  });
  confirmYes.addEventListener('click', async () => {
    await saves.reset();
    onGameReplaced();
  });

  const openButton = el(
    'button',
    { type: 'button', class: 'icon-btn', 'aria-haspopup': 'dialog', 'aria-controls': 'settings' },
    gearIcon(),
    el('span', {}, 'Settings'),
  );
  openButton.addEventListener('click', () => modal.open());
  mount.append(openButton);
}

function gearIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('shape-rendering', 'crispEdges');
  // A pixel-art cog to match the game
  const pixels = ['6,1,4,2', '6,13,4,2', '1,6,2,4', '13,6,2,4', '3,3,10,10'];
  for (const p of pixels) {
    const [x, y, w, h] = p.split(',');
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', x ?? '0');
    rect.setAttribute('y', y ?? '0');
    rect.setAttribute('width', w ?? '0');
    rect.setAttribute('height', h ?? '0');
    rect.setAttribute('fill', 'currentColor');
    svg.append(rect);
  }
  const hole = document.createElementNS(ns, 'rect');
  for (const [k, v] of Object.entries({
    x: '6',
    y: '6',
    width: '4',
    height: '4',
    fill: 'var(--paper)',
  }))
    hole.setAttribute(k, v);
  svg.append(hole);
  return svg;
}

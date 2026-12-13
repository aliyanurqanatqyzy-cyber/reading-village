import type { GameStore } from '../../core/game-store.js';
import type { Action } from '../../core/actions.js';
import type { GameState } from '../../core/types.js';
import type { BuildingId } from '../../game/map.js';
import { el } from '../dom.js';
import { createModal } from '../modal.js';
import type { Toaster } from '../toast.js';

/** Everything a panel needs to read and change the game. */
export interface PanelContext {
  getState(): GameState;
  dispatch(action: Action): void;
  /** Re-renders the panel, for changes that live only in the panel (search text, open forms). */
  refresh(): void;
  toaster: Toaster;
  newId(): string;
  now(): Date;
}

export interface PanelDefinition {
  title: string;
  /** CSS colour for the patterned header. */
  accent: string; /** The building it belongs to (for the VISITED stamp); none for the market stall. */
  building: BuildingId | null;
  /** Draws the panel content from the current state. Called again after every change. */
  render(root: HTMLElement, state: GameState, ctx: PanelContext): void;
  /** Stops timers or other work when the panel closes. */
  cleanup?(): void;
}

export interface PanelHost {
  open(definition: PanelDefinition): void;
  close(): void;
}

export interface PanelHostOptions {
  store: GameStore;
  toaster: Toaster;
  onOpenChange(open: boolean): void;
  /** "Back to the village": close the panel and walk outside. */
  onLeaveBuilding(): void;
}

/**
 * One modal that shows whichever building panel is open.
 * It re-renders on every state change and puts keyboard focus back where it was.
 */
export function createPanelHost({
  store,
  toaster,
  onOpenChange,
  onLeaveBuilding,
}: PanelHostOptions): PanelHost {
  let current: PanelDefinition | null = null;
  let unsubscribe: (() => void) | null = null;

  const modal = createModal({
    id: 'panel',
    title: '',
    className: 'modal--panel',
    onOpen: () => onOpenChange(true),
    onClose: () => {
      unsubscribe?.();
      unsubscribe = null;
      current?.cleanup?.();
      current = null;
      onOpenChange(false);
    },
  });

  const stamp = el('p', { class: 'stamp', hidden: true }, 'Visited');
  const content = el('div', { class: 'panel' });
  const backButton = el(
    'button',
    { type: 'button', class: 'btn panel__back' },
    'Back to the village',
  );
  backButton.addEventListener('click', () => {
    modal.close();
    onLeaveBuilding();
  });
  modal.body.append(stamp, content, backButton);

  const ctx: PanelContext = {
    getState: () => store.getState(),
    dispatch: (action) => store.dispatch(action),
    refresh: () => render(),
    toaster,
    newId: () => crypto.randomUUID(),
    now: () => new Date(),
  };

  function render() {
    if (!current) return;
    const state = store.getState();

    // Remember focus by data-key, so a re-render does not lose the user's place
    const active = document.activeElement;
    const key =
      active instanceof HTMLElement && content.contains(active) ? active.dataset.key : undefined;
    const selection: [number | null, number | null] | null =
      active instanceof HTMLInputElement && ['text', 'search'].includes(active.type)
        ? [active.selectionStart, active.selectionEnd]
        : null;
    stamp.hidden = !current.building || !state.world.visited.includes(current.building);
    content.replaceChildren();
    current.render(content, state, ctx);

    if (key) {
      const next = content.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
      next?.focus();
      if (selection && next instanceof HTMLInputElement)
        next.setSelectionRange(selection[0], selection[1]);
    }
  }

  return {
    open(definition) {
      current = definition;
      modal.setTitle(definition.title);
      modal.setAccent(definition.accent);
      unsubscribe?.();
      unsubscribe = store.subscribe(() => render());
      render();
      modal.open();
    },
    close: () => modal.close(),
  };
}

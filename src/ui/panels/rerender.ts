/**
 * Replaces a container's content and puts keyboard focus back on the element
 * with the same data-key (and the same text selection), so a re-render never
 * loses the user's place.
 */
export function rerender(container: HTMLElement, draw: () => void): void {
  const active = document.activeElement;
  const key =
    active instanceof HTMLElement && container.contains(active) ? active.dataset.key : undefined;
  const selection: [number | null, number | null] | null =
    active instanceof HTMLInputElement && ['text', 'search'].includes(active.type)
      ? [active.selectionStart, active.selectionEnd]
      : null;

  container.replaceChildren();
  draw();

  if (key) {
    const next = container.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
    next?.focus({ preventScroll: true });
    if (selection && next instanceof HTMLInputElement)
      next.setSelectionRange(selection[0], selection[1]);
  }
}

import type { RewardBook } from '../content/reward-books.js';
import type { Zone } from '../game/map.js';
import { el } from './dom.js';
import { createModal } from './modal.js';

const CONFETTI_COLORS = ['#E84A8A', '#3D7BF0', '#FFC933', '#18B892', '#FF8A3D', '#6C5CE7'];

export interface LevelUp {
  show(
    level: number,
    rewards: { book: RewardBook | null; zones: readonly Zone[]; xpToNext: number },
  ): void;
}

/** A small celebration when the player reaches a new level. */
export function createLevelUp(onOpenChange: (open: boolean) => void): LevelUp {
  const confetti = el('div', { class: 'confetti', 'aria-hidden': 'true' });
  const modal = createModal({
    id: 'level-up',
    title: 'Level up!',
    accent: 'var(--building-observatory)',
    className: 'modal--celebrate',
    onOpen: () => onOpenChange(true),
    onClose: () => {
      confetti.replaceChildren();
      onOpenChange(false);
    },
  });

  return {
    show(level, { book, zones, xpToNext }) {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      confetti.replaceChildren(
        ...(reducedMotion
          ? []
          : Array.from({ length: 36 }, (_, i) =>
              el('span', {
                style: `--x: ${(i * 37) % 100}%; --delay: ${(i % 9) * 0.07}s; --c: ${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}; --r: ${(i * 47) % 360}deg`,
              }),
            )),
      );

      const close = el('button', { type: 'button', class: 'btn btn--primary' }, 'Keep reading');
      close.addEventListener('click', () => modal.close());

      const items: HTMLElement[] = [];
      for (const zone of zones)
        items.push(
          el(
            'li',
            {},
            el('strong', {}, `${zone.name} is open. `),
            'Follow the green arrows on the signs.',
          ),
        );
      if (book) {
        items.push(
          el(
            'li',
            {},
            el('strong', {}, `New on your list: ${book.title}`),
            ` by ${book.author} (${book.year}). `,
            el(
              'a',
              { href: book.url, target: '_blank', rel: 'noopener noreferrer' },
              'Read it free on Project Gutenberg',
            ),
          ),
        );
      }

      modal.body.replaceChildren(
        confetti,
        el(
          'p',
          { class: 'level-up__number' },
          el('span', { class: 'visually-hidden' }, 'You reached level '),
          String(level),
        ),
        el('ul', { class: 'level-up__list' }, ...items),
        el('p', { class: 'field__help' }, `${xpToNext} XP to the next level.`),
        el('div', { class: 'btn-row' }, close),
      );
      modal.open();
    },
  };
}

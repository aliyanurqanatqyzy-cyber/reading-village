import { BUILDINGS } from '../game/map.js';
import { dayKey } from '../core/rules/books.js';
import { trackedQuests } from '../core/rules/quests.js';
import { currentStreak, pagesBetween, weekKey } from '../core/rules/streak.js';
import { levelFromXp } from '../core/rules/xp.js';
import type { GameState } from '../core/types.js';
import { el } from './dom.js';
import { plural } from './format.js';

type IconName = 'coin' | 'book' | 'page' | 'flame' | 'house' | 'bookmark';

/** Tiny pixel icons, drawn as SVG rectangles to match the game. */
const ICONS: Record<IconName, ReadonlyArray<readonly [number, number, number, number, string]>> = {
  coin: [
    [2, 1, 4, 6, '#E8961C'],
    [1, 2, 6, 4, '#E8961C'],
    [2, 2, 4, 4, '#FFC933'],
    [3, 3, 1, 2, '#FFF3B0'],
  ],
  book: [
    [1, 1, 6, 6, '#3D7BF0'],
    [1, 1, 1, 6, '#2A3550'],
    [3, 2, 3, 1, '#FFFFFF'],
  ],
  page: [
    [1, 0, 6, 8, '#8E97AA'],
    [2, 1, 4, 6, '#FFFFFF'],
    [3, 3, 2, 1, '#8E97AA'],
    [3, 5, 2, 1, '#8E97AA'],
  ],
  flame: [
    [3, 1, 2, 2, '#FFC933'],
    [2, 3, 4, 3, '#FF8A3D'],
    [3, 4, 2, 2, '#FFC933'],
    [2, 6, 4, 1, '#E8402F'],
  ],
  bookmark: [
    [2, 0, 4, 7, '#E8961C'],
    [2, 0, 3, 6, '#FFC933'],
    [2, 7, 1, 1, '#FFC933'],
    [4, 7, 1, 1, '#FFC933'],
  ],
  house: [
    [2, 1, 4, 1, '#E84A8A'],
    [1, 2, 6, 2, '#E84A8A'],
    [2, 4, 4, 3, '#FFF1DC'],
    [4, 5, 1, 2, '#18B892'],
  ],
};

export function pixelIcon(name: IconName): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 8 8');
  svg.setAttribute('class', 'pixel-icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('shape-rendering', 'crispEdges');
  for (const [x, y, w, h, fill] of ICONS[name]) {
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(w));
    rect.setAttribute('height', String(h));
    rect.setAttribute('fill', fill);
    svg.append(rect);
  }
  return svg;
}

export interface HudOptions {
  onOpenQuests: () => void;
}

export interface Hud {
  update(state: GameState, now: Date): void;
}

/** The top bar: level, XP, coins and reading stats, plus a small quest tracker. */
export function createHud(parent: HTMLElement, { onOpenQuests }: HudOptions): Hud {
  const levelNumber = el('span', { class: 'hud__level-number' });
  const xpBar = el('span', { class: 'hud__xp-fill' });
  const xpText = el('span', { class: 'hud__xp-text' });
  const coins = el('span', { class: 'hud__value' });
  const books = el('span', { class: 'hud__value' });
  const pages = el('span', { class: 'hud__value' });
  const streak = el('span', { class: 'hud__value' });
  const places = el('span', { class: 'hud__value' });
  const marks = el('span', { class: 'hud__value' });

  const stat = (icon: IconName, value: HTMLElement, label: string) =>
    el('li', { class: 'hud__stat', title: label }, pixelIcon(icon), value);

  const bar = el(
    'section',
    { class: 'hud', 'aria-label': 'Your progress' },
    el(
      'div',
      { class: 'hud__level' },
      el(
        'span',
        { class: 'hud__level-badge' },
        el('span', { class: 'hud__level-label' }, 'Level'),
        levelNumber,
      ),
      el(
        'span',
        { class: 'hud__xp' },
        el('span', { class: 'hud__xp-track', 'aria-hidden': 'true' }, xpBar),
        xpText,
      ),
    ),
    el(
      'ul',
      { class: 'hud__stats' },
      stat('coin', coins, 'Coins'),
      stat('book', books, 'Books finished'),
      stat('page', pages, 'Pages this week'),
      stat('flame', streak, 'Reading streak'),
      stat('house', places, 'Places visited'),
      stat('bookmark', marks, 'Hidden bookmarks found'),
    ),
  );

  const questList = el('ol', { class: 'tracker__list' });
  const questButton = el(
    'button',
    { type: 'button', class: 'tracker__title' },
    'Quests',
    el('kbd', {}, 'J'),
  );
  questButton.addEventListener('click', onOpenQuests);
  const tracker = el(
    'section',
    { class: 'tracker', 'aria-label': 'Active quests' },
    questButton,
    questList,
  );

  parent.append(bar, tracker);

  return {
    update(state, now) {
      const info = levelFromXp(state.progress.xp);
      levelNumber.textContent = String(info.level);
      xpBar.style.width = `${Math.round((info.current / info.needed) * 100)}%`;
      xpText.textContent = `${info.current} / ${info.needed} XP`;

      const finished = state.books.filter((b) => b.status === 'finished').length;
      const weekPages = pagesBetween(state.readingLog, weekKey(now), dayKey(now));
      const days = currentStreak(state.readingLog, now);
      const visited = BUILDINGS.filter((b) => state.world.visited.includes(b.id)).length;
      // Visible numbers are short; the hidden text reads well in a screen reader
      const value = (node: HTMLElement, shown: string, spoken: string) => {
        node.replaceChildren(
          el('span', { 'aria-hidden': 'true' }, shown),
          el('span', { class: 'visually-hidden' }, spoken),
        );
      };
      value(coins, String(state.progress.coins), plural(state.progress.coins, 'coin'));
      value(books, String(finished), `${plural(finished, 'book')} finished`);
      value(pages, String(weekPages), `${plural(weekPages, 'page')} this week`);
      value(streak, String(days), `Reading streak: ${plural(days, 'day')}`);
      value(
        places,
        `${visited}/${BUILDINGS.length}`,
        `${visited} of ${BUILDINGS.length} places visited`,
      );
      const found = state.world.bookmarks.length;
      value(marks, `${found}/5`, `${found} of 5 hidden bookmarks found`);

      const tracked = trackedQuests(state, now);
      questList.replaceChildren(
        ...(tracked.length
          ? tracked.map(({ quest, status, progress }) =>
              el(
                'li',
                { class: `tracker__quest${status === 'ready' ? ' tracker__quest--ready' : ''}` },
                el('span', { class: 'tracker__name' }, quest.title),
                el(
                  'span',
                  { class: 'tracker__progress' },
                  status === 'ready'
                    ? 'Reward ready!'
                    : `${quest.task} · ${progress.current}/${progress.target}`,
                ),
              ),
            )
          : [el('li', { class: 'tracker__empty' }, 'Talk to the villagers for new quests.')]),
      );
    },
  };
}

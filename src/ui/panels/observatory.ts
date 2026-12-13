import { booksPerMonth, pagesPerWeek, readingCalendar, type Bar } from '../../core/rules/stats.js';
import { el } from '../dom.js';
import { formatDay, plural } from '../format.js';
import type { PanelDefinition } from './panel-host.js';
import { section } from './widgets.js';

const SVG = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
  text?: string,
) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A simple bar chart drawn with SVG rectangles (no chart library). */
function barChart(
  id: string,
  title: string,
  bars: Bar[],
  unit: string,
  color: string,
): HTMLElement {
  const width = 560;
  const height = 200;
  const pad = { top: 16, right: 8, bottom: 28, left: 32 };
  const max = Math.max(1, ...bars.map((b) => b.value));
  const step = (width - pad.left - pad.right) / bars.length;
  const barW = Math.max(6, step * 0.62);
  const scaleY = (v: number) => (v / max) * (height - pad.top - pad.bottom);

  const svg = svgEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'chart',
    role: 'img',
    'aria-labelledby': `${id}-title ${id}-desc`,
  });
  const total = bars.reduce((s, b) => s + b.value, 0);
  svg.append(svgEl('title', { id: `${id}-title` }, title));
  svg.append(
    svgEl(
      'desc',
      { id: `${id}-desc` },
      `${plural(total, unit)} in total. The busiest was ${bars.reduce((a, b) => (b.value > a.value ? b : a)).longLabel}.`,
    ),
  );

  // gridlines at 0, half and max
  for (const v of [0, max / 2, max]) {
    const y = height - pad.bottom - scaleY(v);
    svg.append(
      svgEl('line', { x1: pad.left, x2: width - pad.right, y1: y, y2: y, class: 'chart__grid' }),
    );
    svg.append(
      svgEl(
        'text',
        { x: pad.left - 6, y: y + 4, class: 'chart__axis', 'text-anchor': 'end' },
        String(Math.round(v)),
      ),
    );
  }
  bars.forEach((bar, i) => {
    const x = pad.left + i * step + (step - barW) / 2;
    const h = scaleY(bar.value);
    const rect = svgEl('rect', {
      x,
      y: height - pad.bottom - h,
      width: barW,
      height: Math.max(h, bar.value ? 2 : 0),
      rx: 3,
      fill: color,
    });
    rect.append(svgEl('title', {}, `${bar.longLabel}: ${plural(bar.value, unit)}`));
    svg.append(rect);
    if (bars.length <= 12 || i % 2 === 0) {
      svg.append(
        svgEl(
          'text',
          { x: x + barW / 2, y: height - 10, class: 'chart__axis', 'text-anchor': 'middle' },
          bar.label,
        ),
      );
    }
  });
  return el('figure', { class: 'chart-figure' }, svg, numbersTable(bars, unit));
}

/** The same numbers as a table, for screen readers and anyone who prefers them. */
function numbersTable(bars: Bar[], unit: string): HTMLElement {
  return el(
    'details',
    { class: 'chart__numbers' },
    el('summary', {}, 'Show the numbers'),
    el(
      'table',
      {},
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          el('th', { scope: 'col' }, 'Period'),
          el('th', { scope: 'col' }, unit[0]?.toUpperCase() + unit.slice(1) + 's'),
        ),
      ),
      el(
        'tbody',
        {},
        ...bars.map((b) =>
          el('tr', {}, el('th', { scope: 'row' }, b.longLabel), el('td', {}, String(b.value))),
        ),
      ),
    ),
  );
}

function calendar(weeks: ReturnType<typeof readingCalendar>): HTMLElement {
  const cell = 12;
  const gap = 3;
  const width = weeks.length * (cell + gap) + 30;
  const height = 7 * (cell + gap) + 4;
  const days = weeks.flat().filter((d) => !d.isFuture);
  const active = days.filter((d) => d.pages > 0).length;
  const svg = svgEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'chart chart--calendar',
    role: 'img',
    'aria-labelledby': 'cal-title cal-desc',
  });
  svg.append(svgEl('title', { id: 'cal-title' }, 'Reading calendar'));
  svg.append(
    svgEl(
      'desc',
      { id: 'cal-desc' },
      `You read on ${plural(active, 'day')} out of the last ${days.length}.`,
    ),
  );
  ['Mon', 'Wed', 'Fri'].forEach((name, i) =>
    svg.append(
      svgEl('text', { x: 0, y: i * 2 * (cell + gap) + cell - 2, class: 'chart__axis' }, name),
    ),
  );
  weeks.forEach((week, w) =>
    week.forEach((day, d) => {
      if (day.isFuture) return;
      const rect = svgEl('rect', {
        x: 30 + w * (cell + gap),
        y: d * (cell + gap),
        width: cell,
        height: cell,
        rx: 2,
        class: `cal cal--${day.level}`,
      });
      rect.append(svgEl('title', {}, `${formatDay(day.date)}: ${plural(day.pages, 'page')}`));
      svg.append(rect);
    }),
  );
  const legend = el(
    'p',
    { class: 'cal-legend', 'aria-hidden': 'true' },
    'Less ',
    ...[0, 1, 2, 3, 4].map((l) => el('span', { class: `cal-swatch cal--${l}` })),
    ' More',
  );
  return el('figure', { class: 'chart-figure' }, svg, legend);
}

export const observatoryPanel: PanelDefinition = {
  title: 'Stats Observatory',
  accent: 'var(--building-observatory)',
  building: 'observatory',
  render(root, state, ctx) {
    const now = ctx.now();
    root.append(
      section(
        'Books per month',
        'chart-books',
        barChart(
          'books-chart',
          'Books finished per month',
          booksPerMonth(state, now),
          'book',
          '#6C5CE7',
        ),
      ),
      section(
        'Pages per week',
        'chart-pages',
        barChart('pages-chart', 'Pages read per week', pagesPerWeek(state, now), 'page', '#18B892'),
      ),
      section('Reading calendar', 'chart-calendar', calendar(readingCalendar(state, now))),
    );
  },
};

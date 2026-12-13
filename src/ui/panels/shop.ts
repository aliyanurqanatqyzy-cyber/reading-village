import { SHOP_CATEGORIES, SHOP_ITEMS, type ShopItem } from '../../content/shop.js';
import type { GameState } from '../../core/types.js';
import { el } from '../dom.js';
import { plural } from '../format.js';
import { pixelIcon } from '../hud.js';
import type { PanelContext, PanelDefinition } from './panel-host.js';
import { section } from './widgets.js';

function itemCard(item: ShopItem, state: GameState, ctx: PanelContext): HTMLElement {
  const owned = item.price === 0 || state.inventory.owned.includes(item.id);
  const coins = state.progress.coins;
  const equipped =
    (item.category === 'pet' && state.inventory.petAccessory === item.id) ||
    (item.category === 'theme' && state.inventory.theme === item.id);

  let action: HTMLElement;
  if (!owned) {
    const short = item.price - coins;
    const buy = el(
      'button',
      {
        type: 'button',
        class: 'btn btn--primary',
        disabled: short > 0,
        'data-key': `buy-${item.id}`,
        'aria-describedby': `price-${item.id}`,
      },
      short > 0 ? `Need ${short} more` : 'Buy',
    );
    buy.addEventListener('click', () => {
      ctx.dispatch({ type: 'shop/bought', itemId: item.id, price: item.price });
      const hint =
        item.category === 'outfit'
          ? 'Find it in the wardrobe in your cabin.'
          : item.category === 'decor'
            ? 'It is in your cabin now.'
            : 'Choose it below to use it.';
      ctx.toaster.show(`You bought ${item.name}. ${hint}`, 'success');
    });
    action = buy;
  } else if (item.category === 'pet' || item.category === 'theme') {
    const toggle = el(
      'button',
      {
        type: 'button',
        class: 'btn',
        'aria-pressed': String(equipped),
        'data-key': `use-${item.id}`,
      },
      equipped
        ? item.category === 'pet'
          ? 'Take off'
          : 'In use'
        : item.category === 'pet'
          ? 'Put on Biscuit'
          : 'Use theme',
    );
    toggle.disabled = item.category === 'theme' && equipped;
    toggle.addEventListener('click', () => {
      if (item.category === 'pet')
        ctx.dispatch({
          type: 'shop/equipped',
          slot: 'petAccessory',
          itemId: equipped ? null : item.id,
        });
      else ctx.dispatch({ type: 'shop/themeChosen', itemId: item.id });
    });
    action = toggle;
  } else {
    action = el('span', { class: 'badge badge--finished' }, 'Owned');
  }

  return el(
    'li',
    { class: `shop-item${owned ? ' shop-item--owned' : ''}` },
    el('span', {
      class: `shop-item__swatch shop-item__swatch--${item.category}`,
      style: `--swatch: ${item.color}`,
      'aria-hidden': 'true',
    }),
    el(
      'div',
      { class: 'shop-item__info' },
      el('p', { class: 'shop-item__name' }, item.name),
      el('p', { class: 'shop-item__text' }, item.description),
      item.price > 0 && !owned
        ? el(
            'p',
            { id: `price-${item.id}`, class: 'shop-item__price' },
            pixelIcon('coin'),
            plural(item.price, 'coin'),
          )
        : null,
    ),
    action,
  );
}

export const shopPanel: PanelDefinition = {
  title: 'Market stall',
  accent: '#0f7f74',
  building: null,
  render(root, state, ctx) {
    root.append(
      el(
        'p',
        { class: 'wallet', role: 'status' },
        pixelIcon('coin'),
        `You have ${plural(state.progress.coins, 'coin')}. Earn more by reading, finishing books and quests.`,
      ),
      ...SHOP_CATEGORIES.map((category) =>
        section(
          category.name,
          `shop-${category.id}`,
          el('p', { class: 'card__text' }, category.text),
          el(
            'ul',
            { class: 'shop-grid' },
            ...SHOP_ITEMS.filter((i) => i.category === category.id).map((item) =>
              itemCard(item, state, ctx),
            ),
          ),
        ),
      ),
    );
  },
};

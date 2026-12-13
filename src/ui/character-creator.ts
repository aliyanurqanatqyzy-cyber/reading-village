import {
  CHARACTER_STYLES,
  HAIR_COLORS,
  MAX_NAME_LENGTH,
  OUTFIT_COLORS,
  SHOP_OUTFIT_COLORS,
  SKIN_TONES,
  cleanName,
  randomAppearance,
  randomName,
  type Option,
} from '../content/characters.js';
import type { Appearance, CharacterStyle } from '../core/types.js';
import { buildPlayerFrames } from '../game/player-art.js';
import type { Direction } from '../game/types.js';
import { el } from './dom.js';
import { createModal } from './modal.js';

export type CreatorMode = 'create' | 'edit';

export interface CharacterCreatorOptions {
  onSubmit(result: { name: string; appearance: Appearance; mode: CreatorMode }): void;
  onOpenChange(open: boolean): void;
}

export interface CharacterCreator {
  /** `owned` are shop item ids; bought outfit colours become selectable. */
  open(
    mode: CreatorMode,
    current: { name: string; appearance: Appearance },
    owned?: readonly string[],
  ): void;
}

const PREVIEW_SCALE = 6;
const TURN_EVERY_MS = 1600;
const DIRECTIONS: readonly Direction[] = ['down', 'right', 'up', 'left'];

type ColorField = Exclude<keyof Appearance, 'style'>;

/** The character creator: shown on first launch, and later from the wardrobe. */
export function createCharacterCreator({
  onSubmit,
  onOpenChange,
}: CharacterCreatorOptions): CharacterCreator {
  let mode: CreatorMode = 'create';
  let appearance: Appearance = randomAppearance();
  let frames = buildPlayerFrames(appearance);
  let animation = 0;

  const modal = createModal({
    id: 'creator',
    title: 'Create your traveler',
    accent: 'var(--building-cabin)',
    className: 'modal--wide',
    onOpen: () => {
      onOpenChange(true);
      startPreview();
    },
    onClose: () => {
      cancelAnimationFrame(animation);
      onOpenChange(false);
    },
  });

  // ---- Preview -----------------------------------------------------------
  const preview = el('canvas', {
    class: 'creator__canvas',
    width: 16 * PREVIEW_SCALE,
    height: 24 * PREVIEW_SCALE,
    role: 'img',
    'aria-label': 'Preview of your character',
  });
  const previewName = el('p', { class: 'creator__nametag' });
  const previewContext = preview.getContext('2d');

  function drawPreview(direction: Direction, frame: number) {
    if (!previewContext) return;
    const image = frames[direction][frame];
    previewContext.imageSmoothingEnabled = false;
    previewContext.clearRect(0, 0, preview.width, preview.height);
    if (image) previewContext.drawImage(image.canvas, 0, 0, preview.width, preview.height);
  }

  function startPreview() {
    cancelAnimationFrame(animation);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawPreview('down', 0);
      return;
    }
    const started = performance.now();
    const tick = (now: number) => {
      const elapsed = now - started;
      const direction =
        DIRECTIONS[Math.floor(elapsed / TURN_EVERY_MS) % DIRECTIONS.length] ?? 'down';
      drawPreview(direction, Math.floor(elapsed / 125) % 4);
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
  }

  // ---- Form --------------------------------------------------------------
  const nameInput = el('input', {
    id: 'creator-name',
    class: 'field__input',
    type: 'text',
    maxlength: MAX_NAME_LENGTH,
    autocomplete: 'off',
    spellcheck: 'false',
    required: true,
    'aria-describedby': 'creator-name-help creator-name-error',
  });
  const nameError = el('p', { id: 'creator-name-error', class: 'field__error', hidden: true });

  const styleThumbs = new Map<CharacterStyle, HTMLCanvasElement>();
  const styleField = el(
    'fieldset',
    { class: 'choice-group' },
    el('legend', { class: 'choice-group__legend' }, 'Look'),
    el(
      'div',
      { class: 'style-cards' },
      ...CHARACTER_STYLES.map((option) => {
        const thumb = el('canvas', { width: 16 * 3, height: 24 * 3, 'aria-hidden': 'true' });
        styleThumbs.set(option.id, thumb);
        return el(
          'label',
          { class: 'style-card' },
          el('input', {
            type: 'radio',
            name: 'style',
            value: option.id,
            class: 'style-card__input',
          }),
          el(
            'span',
            { class: 'style-card__box' },
            thumb,
            el('span', { class: 'style-card__name' }, option.name),
          ),
        );
      }),
    ),
  );

  const swatchGroup = (
    field: ColorField,
    legend: string,
    options: readonly Option[],
    shop = false,
  ) =>
    el(
      'fieldset',
      { class: 'choice-group' },
      el('legend', { class: 'choice-group__legend' }, legend),
      el(
        'div',
        { class: 'swatches-row' },
        ...options.map((option) =>
          el(
            'label',
            { class: 'swatch', title: option.name },
            el('input', { type: 'radio', name: field, value: option.id, class: 'swatch__input' }),
            el('span', { class: 'swatch__chip', style: `--chip: ${option.id}` }),
            el('span', { class: 'visually-hidden' }, option.name),
          ),
        ),
        ...(shop
          ? SHOP_OUTFIT_COLORS.map((option) =>
              el(
                'label',
                { class: 'swatch swatch--shop', title: option.name, 'data-item': option.itemId },
                el('input', {
                  type: 'radio',
                  name: field,
                  value: option.id,
                  class: 'swatch__input',
                }),
                el('span', { class: 'swatch__chip', style: `--chip: ${option.id}` }),
                el('span', { class: 'visually-hidden swatch__label' }, option.name),
              ),
            )
          : []),
      ),
    );

  const randomButton = el('button', { type: 'button', class: 'btn' }, 'Surprise me');
  const cancelButton = el('button', { type: 'button', class: 'btn' }, 'Cancel');
  const submitButton = el('button', { type: 'submit', class: 'btn btn--primary' });

  const form = el(
    'form',
    { class: 'creator__form', novalidate: true },
    el(
      'div',
      { class: 'field' },
      el('label', { for: 'creator-name', class: 'field__label' }, 'Your name'),
      nameInput,
      el('p', { id: 'creator-name-help', class: 'field__help' }, 'Villagers will call you this.'),
      nameError,
    ),
    styleField,
    swatchGroup('hair', 'Hair', HAIR_COLORS),
    swatchGroup('skin', 'Skin tone', SKIN_TONES),
    swatchGroup('coat', 'Coat', OUTFIT_COLORS, true),
    swatchGroup('scarf', 'Scarf and hat', OUTFIT_COLORS, true),
    el(
      'p',
      { class: 'field__help' },
      'Colours with a lock can be bought at the market stall on the square.',
    ),
    el('div', { class: 'btn-row creator__actions' }, randomButton, cancelButton, submitButton),
  );

  modal.body.append(
    el(
      'div',
      { class: 'creator' },
      el('div', { class: 'creator__stage' }, preview, previewName),
      form,
    ),
  );

  // ---- Keeping the form, preview and thumbnails in sync ---------------------
  function refresh() {
    frames = buildPlayerFrames(appearance);
    for (const option of CHARACTER_STYLES) {
      const thumb = styleThumbs.get(option.id);
      const image = buildPlayerFrames({ ...appearance, style: option.id }).down[0];
      const ctx = thumb?.getContext('2d');
      if (!thumb || !ctx || !image) continue;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, thumb.width, thumb.height);
      ctx.drawImage(image.canvas, 0, 0, thumb.width, thumb.height);
    }
    previewName.textContent = cleanName(nameInput.value) || 'Your name';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) drawPreview('down', 0);
  }

  function writeForm() {
    for (const field of ['style', 'hair', 'skin', 'coat', 'scarf'] as const) {
      const input = form.querySelector<HTMLInputElement>(
        `input[name="${field}"][value="${appearance[field]}"]`,
      );
      if (input) input.checked = true;
    }
    refresh();
  }

  form.addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
    appearance = { ...appearance, [input.name]: input.value };
    refresh();
  });

  nameInput.addEventListener('input', () => {
    nameError.hidden = true;
    nameInput.removeAttribute('aria-invalid');
    previewName.textContent = cleanName(nameInput.value) || 'Your name';
  });

  randomButton.addEventListener('click', () => {
    appearance = randomAppearance();
    if (!cleanName(nameInput.value)) nameInput.value = randomName();
    writeForm();
  });

  cancelButton.addEventListener('click', () => modal.close());

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = cleanName(nameInput.value);
    if (!name) {
      nameError.textContent = 'Choose a name so the villagers know what to call you.';
      nameError.hidden = false;
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.focus();
      return;
    }
    onSubmit({ name, appearance: { ...appearance }, mode });
    modal.close();
  });

  return {
    open(nextMode, current, owned = []) {
      // Shop colours are visible but locked until bought
      for (const label of form.querySelectorAll<HTMLLabelElement>('.swatch--shop')) {
        const unlocked = owned.includes(label.dataset.item ?? '');
        const input = label.querySelector('input');
        const name = label.querySelector('.swatch__label');
        const option = SHOP_OUTFIT_COLORS.find((o) => o.itemId === label.dataset.item);
        if (input) input.disabled = !unlocked;
        label.classList.toggle('swatch--locked', !unlocked);
        if (name && option)
          name.textContent = unlocked
            ? option.name
            : `${option.name} (locked, sold at the market stall)`;
      }
      mode = nextMode;
      appearance = mode === 'create' ? randomAppearance() : { ...current.appearance };
      nameInput.value = current.name;
      nameError.hidden = true;
      cancelButton.hidden = mode === 'create';
      submitButton.textContent = mode === 'create' ? 'Start your journey' : 'Save changes';
      modal.setTitle(mode === 'create' ? 'Create your traveler' : 'Change your look');
      writeForm();
      modal.open({ dismissible: mode === 'edit' });
    },
  };
}

import { ApiError } from '../api/client.js';
import { isFriendCode, type FriendsApi } from '../api/friends.js';
import {
  CHEER_MESSAGES,
  type CheerMessage,
  type Friend,
  type FriendProfile,
  type LeaderboardEntry,
} from '../api/types.js';
import type { GameStore } from '../core/game-store.js';
import { dayKey } from '../core/rules/books.js';
import { pagesBetween, weekKey } from '../core/rules/streak.js';
import { buildPlayerFrames } from '../game/player-art.js';
import type { Appearance } from '../core/types.js';
import { el } from './dom.js';
import { plural } from './format.js';
import { createModal } from './modal.js';
import type { Toaster } from './toast.js';

export interface FriendsUi {
  open(): void;
}

type View = { kind: 'list' } | { kind: 'profile'; id: string };

/** A pixel portrait drawn with the same art as the game. */
function avatar(appearance: Appearance, scale = 3): HTMLCanvasElement {
  const frame = buildPlayerFrames(appearance).down[0];
  const canvas = el('canvas', {
    class: 'avatar',
    width: 16 * scale,
    height: 24 * scale,
    'aria-hidden': 'true',
  });
  const ctx = canvas.getContext('2d');
  if (ctx && frame) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frame.canvas, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

function lastActive(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (Number.isNaN(days)) return '';
  if (days <= 0) return 'Read today';
  if (days === 1) return 'Read yesterday';
  return `Read ${days} days ago`;
}

const errorText = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Something went wrong. Try again.';

export function createFriends(options: {
  api: FriendsApi;
  usesMocks: boolean;
  store: GameStore;
  toaster: Toaster;
  mount: HTMLElement;
  onOpenChange: (open: boolean) => void;
}): FriendsUi {
  const { api, usesMocks, store, toaster, mount, onOpenChange } = options;
  let view: View = { kind: 'list' };
  /** Increases on every load, so an old, slow answer never replaces a newer one. */
  let loadId = 0;

  const modal = createModal({
    id: 'friends',
    title: 'Friends',
    accent: 'var(--building-library)',
    className: 'modal--panel',
    onOpen: () => onOpenChange(true),
    onClose: () => onOpenChange(false),
  });

  function setBody(...children: Array<Node | null>) {
    const note = usesMocks
      ? el(
          'p',
          { class: 'demo-note' },
          el('strong', {}, 'Demo friends. '),
          'These readers are made up and answered by a pretend server in your browser.',
        )
      : null;
    modal.body.replaceChildren(...[note, ...children].filter((n): n is Node => n !== null));
  }

  function loading(text: string) {
    modal.body.setAttribute('aria-busy', 'true');
    setBody(el('p', { class: 'loading', role: 'status' }, text));
  }

  function failed(error: unknown, retry: () => void) {
    modal.body.removeAttribute('aria-busy');
    const again = el('button', { type: 'button', class: 'btn' }, 'Try again');
    again.addEventListener('click', retry);
    setBody(el('div', { class: 'confirm', role: 'alert' }, el('p', {}, errorText(error)), again));
    again.focus();
  }

  // ---- The list: friends, leaderboard, add a friend ----------------------------------
  async function showList() {
    view = { kind: 'list' };
    const id = ++loadId;
    loading('Loading your friends…');
    try {
      const [friends, board] = await Promise.all([api.list(), api.leaderboard()]);
      if (id !== loadId) return;
      modal.body.removeAttribute('aria-busy');
      setBody(friendList(friends), leaderboard(board), addFriendForm());
    } catch (error) {
      if (id === loadId) failed(error, () => void showList());
    }
  }

  function friendList(friends: Friend[]): HTMLElement {
    return el(
      'section',
      { class: 'card', 'aria-labelledby': 'friends-heading' },
      el('h3', { id: 'friends-heading', class: 'card__title' }, `Your friends (${friends.length})`),
      friends.length
        ? el(
            'ul',
            { class: 'friend-grid' },
            ...friends.map((friend) => {
              const viewButton = el('button', { type: 'button', class: 'btn' }, 'Profile');
              viewButton.addEventListener('click', () => void showProfile(friend.id));
              return el(
                'li',
                { class: 'friend' },
                avatar(friend.appearance),
                el(
                  'div',
                  { class: 'friend__info' },
                  el('p', { class: 'friend__name' }, friend.name),
                  el(
                    'p',
                    { class: 'friend__meta' },
                    `Level ${friend.level} · ${plural(friend.booksRead, 'book')} read`,
                  ),
                  el(
                    'p',
                    { class: 'friend__meta' },
                    friend.favoriteBook ? `Favourite: ${friend.favoriteBook}` : 'No favourite yet',
                  ),
                  el('p', { class: 'friend__meta' }, lastActive(friend.lastActive)),
                ),
                viewButton,
              );
            }),
          )
        : el('p', { class: 'empty' }, 'No friends yet. Add one with a friend code below.'),
    );
  }

  function leaderboard(entries: LeaderboardEntry[]): HTMLElement {
    const state = store.getState();
    const now = new Date();
    const mine = pagesBetween(state.readingLog, weekKey(now), dayKey(now));
    const rows = [
      ...entries,
      { id: 'you', name: `${state.profile.name || 'You'} (you)`, pagesThisWeek: mine },
    ].sort((a, b) => b.pagesThisWeek - a.pagesThisWeek);
    const top = Math.max(1, ...rows.map((r) => r.pagesThisWeek));
    return el(
      'section',
      { class: 'card', 'aria-labelledby': 'board-heading' },
      el('h3', { id: 'board-heading', class: 'card__title' }, 'This week'),
      el('p', { class: 'card__text' }, 'Pages read since Monday.'),
      el(
        'ol',
        { class: 'board' },
        ...rows.map((row) =>
          el(
            'li',
            { class: `board__row${row.id === 'you' ? ' board__row--you' : ''}` },
            el('span', { class: 'board__name' }, row.name),
            el(
              'span',
              { class: 'board__bar', 'aria-hidden': 'true' },
              el('span', { style: `width: ${Math.round((row.pagesThisWeek / top) * 100)}%` }),
            ),
            el('span', { class: 'board__pages' }, plural(row.pagesThisWeek, 'page')),
          ),
        ),
      ),
    );
  }

  function addFriendForm(): HTMLElement {
    const input = el('input', {
      id: 'friend-code',
      class: 'field__input',
      autocomplete: 'off',
      placeholder: 'READ-1234',
      'aria-describedby': 'friend-code-help',
    });
    const error = el('p', { id: 'friend-code-error', class: 'field__error', hidden: true });
    const submit = el('button', { type: 'submit', class: 'btn btn--primary' }, 'Add friend');
    const form = el(
      'form',
      { class: 'log-form', novalidate: true },
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'friend-code', class: 'field__label' }, 'Friend code'),
        input,
      ),
      submit,
      el(
        'p',
        { id: 'friend-code-help', class: 'field__help log-form__wide' },
        usesMocks ? 'In the demo, try READ-2024.' : 'Ask your friend for their code.',
      ),
      error,
    );
    const showError = (text: string) => {
      error.textContent = text;
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'friend-code-help friend-code-error');
      input.focus();
    };
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!isFriendCode(input.value)) {
        showError('Friend codes look like READ-1234.');
        return;
      }
      submit.disabled = true;
      submit.textContent = 'Adding…';
      try {
        const friend = await api.add(input.value);
        toaster.show(`${friend.name} is now your friend!`, 'success');
        await showList();
      } catch (e) {
        submit.disabled = false;
        submit.textContent = 'Add friend';
        showError(errorText(e));
      }
    });
    return el(
      'section',
      { class: 'card', 'aria-labelledby': 'add-friend-heading' },
      el('h3', { id: 'add-friend-heading', class: 'card__title' }, 'Add a friend'),
      form,
    );
  }

  // ---- One friend's profile ----------------------------------------------------------------
  async function showProfile(id: string) {
    view = { kind: 'profile', id };
    const load = ++loadId;
    loading('Loading profile…');
    try {
      const friend = await api.profile(id);
      if (load !== loadId) return;
      modal.body.removeAttribute('aria-busy');
      setBody(profileView(friend));
      modal.body.querySelector<HTMLElement>('.profile__back')?.focus();
    } catch (error) {
      if (load === loadId) failed(error, () => void showProfile(id));
    }
  }

  function profileView(friend: FriendProfile): HTMLElement {
    const back = el('button', { type: 'button', class: 'btn profile__back' }, '← All friends');
    back.addEventListener('click', () => void showList());
    const cheers = el('span', {}, String(friend.cheersReceived));

    let chosen: CheerMessage = CHEER_MESSAGES[0];
    const send = el('button', { type: 'submit', class: 'btn btn--primary' }, 'Send cheer');
    const cheerForm = el(
      'form',
      { class: 'cheer-form' },
      el(
        'fieldset',
        { class: 'choice-group' },
        el('legend', { class: 'field__label' }, `Send ${friend.name} a reading cheer`),
        ...CHEER_MESSAGES.map((message, i) => {
          const radio = el('input', {
            type: 'radio',
            name: 'cheer',
            value: message,
            checked: i === 0,
          });
          radio.addEventListener('change', () => {
            chosen = message;
          });
          return el('label', { class: 'cheer-option' }, radio, ` ${message}`);
        }),
      ),
      send,
    );
    cheerForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      send.disabled = true;
      send.textContent = 'Sending…';
      try {
        const result = await api.cheer(friend.id, chosen);
        cheers.textContent = String(result.cheersReceived);
        toaster.show(`Cheer sent to ${friend.name}: "${result.message}"`, 'success');
      } catch (error) {
        toaster.show(errorText(error), 'error');
      } finally {
        send.disabled = false;
        send.textContent = 'Send cheer';
      }
    });

    return el(
      'section',
      { class: 'card profile', 'aria-labelledby': 'profile-name' },
      back,
      el(
        'div',
        { class: 'profile__head' },
        avatar(friend.appearance, 5),
        el(
          'div',
          {},
          el('h3', { id: 'profile-name', class: 'card__title' }, friend.name),
          el('p', { class: 'friend__meta' }, lastActive(friend.lastActive)),
        ),
      ),
      el(
        'dl',
        { class: 'stats-row' },
        el('div', {}, el('dt', {}, 'Level'), el('dd', {}, String(friend.level))),
        el('div', {}, el('dt', {}, 'Books read'), el('dd', {}, String(friend.booksRead))),
        el(
          'div',
          {},
          el('dt', {}, 'This week'),
          el('dd', {}, plural(friend.pagesThisWeek, 'page')),
        ),
        el('div', {}, el('dt', {}, 'Cheers'), el('dd', {}, cheers)),
      ),
      el(
        'p',
        { class: 'card__text' },
        friend.favoriteBook ? `Favourite book: ${friend.favoriteBook}` : 'No favourite book yet.',
      ),
      friend.recentBooks.length
        ? el(
            'div',
            {},
            el('h4', { class: 'field__label' }, 'Reading lately'),
            el(
              'ul',
              { class: 'recent-books' },
              ...friend.recentBooks.map((b) => el('li', {}, `${b.title} by ${b.author}`)),
            ),
          )
        : null,
      cheerForm,
    );
  }

  // ---- Toolbar button ----------------------------------------------------------------------
  const button = el(
    'button',
    { type: 'button', class: 'icon-btn', 'aria-haspopup': 'dialog', 'aria-controls': 'friends' },
    'Friends',
    el('kbd', {}, 'F'),
  );
  button.addEventListener('click', () => open());
  mount.prepend(button);

  function open() {
    if (modal.isOpen) return;
    modal.open();
    void (view.kind === 'profile' ? showProfile(view.id) : showList());
  }

  return { open };
}

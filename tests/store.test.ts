import { describe, expect, it, vi } from 'vitest';
import { createGameStore } from '../src/core/game-store.js';
import { createInitialState } from '../src/core/initial-state.js';
import { reducer } from '../src/core/reducer.js';
import { createStore } from '../src/core/store.js';

describe('createStore', () => {
  it('notifies listeners only when the state changes', () => {
    const store = createStore((n: number, by: number) => n + by, 0);
    const listener = vi.fn();
    store.subscribe(listener);

    store.dispatch(2);
    store.dispatch(0); // same number -> no change
    expect(store.getState()).toBe(2);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(2, 0);
  });

  it('stops calling a listener after unsubscribe', () => {
    const store = createStore((n: number, by: number) => n + by, 0);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.dispatch(1);
    expect(listener).not.toHaveBeenCalled();
  });

  it('refuses to dispatch from inside a reducer', () => {
    const store = createStore<number, number>((n) => {
      store.dispatch(1);
      return n;
    }, 0);
    expect(() => store.dispatch(1)).toThrow(/must not dispatch/);
  });
});

describe('game reducer', () => {
  it('records the player position and keeps the same object when nothing moved', () => {
    const moved = reducer(createInitialState(), {
      type: 'world/playerMoved',
      position: { x: 10, y: 20 },
    });
    expect(moved.world.position).toEqual({ x: 10, y: 20 });
    expect(reducer(moved, { type: 'world/playerMoved', position: { x: 10, y: 20 } })).toBe(moved);
  });

  it('remembers each visited place once', () => {
    let state = createInitialState();
    state = reducer(state, { type: 'world/placeVisited', placeId: 'library' });
    state = reducer(state, { type: 'world/placeVisited', placeId: 'library' });
    expect(state.world.visited).toEqual(['library']);
  });

  it('merges settings changes', () => {
    const state = reducer(createInitialState(), {
      type: 'settings/updated',
      changes: { sound: true },
    });
    expect(state.settings).toEqual({ sound: true, theme: 'day' });
  });

  it('does not change the previous state object', () => {
    const before = createInitialState();
    const snapshot = structuredClone(before);
    reducer(before, { type: 'world/placeVisited', placeId: 'cabin' });
    expect(before).toEqual(snapshot);
  });

  it('starts a brand-new game on reset', () => {
    const store = createGameStore();
    store.dispatch({ type: 'world/placeVisited', placeId: 'cabin' });
    store.dispatch({ type: 'game/reset' });
    expect(store.getState()).toEqual(createInitialState());
  });
});

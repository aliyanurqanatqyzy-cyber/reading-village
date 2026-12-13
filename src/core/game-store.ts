import type { Action } from './actions.js';
import { createInitialState } from './initial-state.js';
import { reducer } from './reducer.js';
import { createStore, type Store } from './store.js';
import type { GameState } from './types.js';

export type GameStore = Store<GameState, Action>;

export function createGameStore(initialState: GameState = createInitialState()): GameStore {
  return createStore(reducer, initialState);
}

import type { Action } from './actions.js';
import { createInitialState } from './initial-state.js';
import type { GameState } from './types.js';

/**
 * Pure function: old state + action -> new state.
 * It never changes the old state; it returns a new object when something changes,
 * and the same object when nothing does (so listeners can skip work).
 */
export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'game/loaded':
      return action.state;

    case 'game/reset':
      return createInitialState();

    case 'profile/created':
      return {
        ...state,
        profile: {
          name: action.name,
          appearance: { ...action.appearance },
          createdAt: action.createdAt,
        },
      };

    case 'profile/updated':
      return {
        ...state,
        profile: { ...state.profile, name: action.name, appearance: { ...action.appearance } },
      };

    case 'world/playerMoved': {
      const { x, y } = action.position;
      const current = state.world.position;
      if (current && current.x === x && current.y === y) return state;
      return { ...state, world: { ...state.world, position: { x, y } } };
    }

    case 'world/placeVisited': {
      if (state.world.visited.includes(action.placeId)) return state;
      return {
        ...state,
        world: { ...state.world, visited: [...state.world.visited, action.placeId] },
      };
    }

    case 'settings/updated':
      return { ...state, settings: { ...state.settings, ...action.changes } };
  }
}

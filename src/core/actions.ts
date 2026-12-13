import type { Appearance, GameState, Point, Settings } from './types.js';

/**
 * Every change to the game state is described by one of these actions.
 * The `type` names read like events: "this happened".
 */
export type Action =
  | { type: 'game/loaded'; state: GameState }
  | { type: 'game/reset' }
  | { type: 'profile/created'; name: string; appearance: Appearance; createdAt: string }
  | { type: 'profile/updated'; name: string; appearance: Appearance }
  | { type: 'world/playerMoved'; position: Point }
  | { type: 'world/placeVisited'; placeId: string }
  | { type: 'settings/updated'; changes: Partial<Settings> };

export type ActionType = Action['type'];

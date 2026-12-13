import type { GameState } from '../core/types.js';

/**
 * Version of the save format. Raise it whenever GameState changes shape,
 * and add a migration from the previous version in migrations.ts.
 */
export const CURRENT_SCHEMA_VERSION = 6;

export interface SaveFile {
  /** Tells us which migrations an old save still needs. */
  schemaVersion: number;
  savedAt: string;
  state: GameState;
}

/** Thrown when a save cannot be read. The message is safe to show to the player. */
export class SaveError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'SaveError';
  }
}

export function toSaveFile(state: GameState, now: Date = new Date()): SaveFile {
  return { schemaVersion: CURRENT_SCHEMA_VERSION, savedAt: now.toISOString(), state };
}

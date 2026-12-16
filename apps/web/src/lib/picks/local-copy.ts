import type { Side } from '@kickoff/core';

/*
 * The player's own picks, kept on this device. The server only ever has them sealed, so this copy
 * is what lets the page show your picks again before the deadline. Another device shows them as
 * sealed instead.
 */

/**
 * `picks` is what the player has chosen on this device. `sent` is what this device last sealed
 * and saved, so the page can tell whether anything changed since.
 */
export type LocalPicksKind = 'picks' | 'sent';

/** Keyed by the player, not the pool: one pick counts in every pool (#445). */
export const localPicksKey = (userId: string, roundId: string, kind: LocalPicksKind = 'picks') =>
  `kickoff:${kind}:${userId}:${roundId}`;

const SIDES: ReadonlySet<unknown> = new Set(['home', 'draw', 'away']);

/** Reads a stored copy, ignoring anything that isn't a match id mapped to a side. */
export const parseLocalPicks = (raw: string | null): Record<string, Side> => {
  try {
    const value: unknown = JSON.parse(raw ?? '{}');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter((entry): entry is [string, Side] => SIDES.has(entry[1])),
    );
  } catch {
    // Unreadable: start fresh rather than fail the page.
    return {};
  }
};

export const saveLocalPicks = (
  storage: Pick<Storage, 'setItem'>,
  key: string,
  picks: Readonly<Record<string, Side>>,
): void => {
  try {
    storage.setItem(key, JSON.stringify(picks));
  } catch {
    // Private browsing or a full quota: the picks are still sealed on the server.
  }
};

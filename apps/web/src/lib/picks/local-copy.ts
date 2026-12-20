import { isPickableScore } from '@kickoff/core';

import type { Score, Tap } from '@kickoff/core';

/*
 * The player's own picks, kept on this device. The server only ever has them sealed, so this copy
 * is what lets the page show your picks again before the deadline. Another device shows them as
 * sealed instead.
 */

/** A score as typed: a box can still be empty. */
export interface TypedScore {
  readonly home: number | null;
  readonly away: number | null;
}

/**
 * One match's pick on this device: the Home or Away tap and the typed score, each saved on its
 * own (#467). Either can be missing.
 */
export interface LocalPick {
  readonly tap?: Tap;
  readonly score?: TypedScore;
}

export type LocalPicks = Readonly<Record<string, LocalPick>>;

/**
 * `picks` is what the player has chosen on this device. `sent` is what this device last sealed
 * and saved, so the page can tell whether anything changed since.
 */
export type LocalPicksKind = 'picks' | 'sent';

/** Keyed by the player, not the league: one pick counts in every league (#445). */
export const localPicksKey = (userId: string, roundId: string, kind: LocalPicksKind = 'picks') =>
  `kickoff:${kind}:${userId}:${roundId}`;

/** A score with both boxes filled in and in range, or `null`. */
export const fullScore = (score: TypedScore | undefined): Score | null => {
  if (score === undefined || score.home === null || score.away === null) return null;
  const full = { home: score.home, away: score.away };
  return isPickableScore(full) ? full : null;
};

const isTap = (value: unknown): value is Tap => value === 'home' || value === 'away';

const isGoals = (value: unknown): value is number | null =>
  value === null || (typeof value === 'number' && isPickableScore({ home: value, away: 0 }));

const readPick = (value: unknown): LocalPick | null => {
  // Copies from before score picks held the tap alone. A Draw has no tap any more.
  if (isTap(value)) return { tap: value };
  if (typeof value !== 'object' || value === null) return null;
  const { tap, score } = value as { tap?: unknown; score?: unknown };
  const pick: { tap?: Tap; score?: TypedScore } = {};
  if (isTap(tap)) pick.tap = tap;
  if (typeof score === 'object' && score !== null) {
    const { home, away } = score as { home?: unknown; away?: unknown };
    if (isGoals(home) && isGoals(away) && (home !== null || away !== null)) {
      pick.score = { home, away };
    }
  }
  return pick.tap === undefined && pick.score === undefined ? null : pick;
};

/** Reads a stored copy, ignoring anything that isn't a match id mapped to a tap or a score. */
export const parseLocalPicks = (raw: string | null): Record<string, LocalPick> => {
  try {
    const value: unknown = JSON.parse(raw ?? '{}');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).flatMap(([matchId, entry]) => {
        const pick = readPick(entry);
        return pick === null ? [] : [[matchId, pick]];
      }),
    );
  } catch {
    // Unreadable: start fresh rather than fail the page.
    return {};
  }
};

export const saveLocalPicks = (
  storage: Pick<Storage, 'setItem'>,
  key: string,
  picks: LocalPicks,
): void => {
  try {
    storage.setItem(key, JSON.stringify(picks));
  } catch {
    // Private browsing or a full quota: the picks are still sealed on the server.
  }
};

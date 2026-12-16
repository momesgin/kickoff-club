import {
  latestRound,
  openPick,
  SealedPickError,
  TooEarlyError,
  type DrandChain,
  type Side,
  type Timelock,
} from '@kickoff/core';
import {
  discardInvalidPicks,
  listOpenablePicks,
  lockDueRounds,
  saveRevealedPicks,
  type Database,
} from '@kickoff/db';

import { rescoreChangedPools } from '../pools/rescore.ts';

/**
 * The most picks one run opens. Opening a pick takes about 17 ms once its round's beacon is
 * checked (measured on a 2.3 GHz Xeon for #441), so a full batch takes about 35 seconds. That
 * leaves room for saving the picks, the tables and the emails within the 120 seconds the workflow
 * waits, even on a machine half as fast. Later runs open the rest.
 */
export const REVEAL_BATCH = 2_000;

/**
 * The most picks one run opens. Opening a pick takes about 17 ms once its round's beacon is
 * checked (measured on a 2.3 GHz Xeon for #441), so a full batch takes about 35 seconds. That
 * leaves room for saving the picks, the tables and the emails within the 120 seconds the workflow
 * waits, even on a machine half as fast. Later runs open the rest.
 */
export const REVEAL_BATCH = 2_000;

export interface RevealRun {
  /** Rounds whose deadline was recorded in this run. */
  readonly locked: number;
  readonly revealed: number;
  /** Picks that opened to another player's or match's row, or to nothing we wrote. */
  readonly discarded: number;
  /** Picks that couldn't be opened yet (drand unreachable); the next run tries again. */
  readonly failed: number;
  /** True when this run opened a full batch and more picks are waiting for the next runs. */
  readonly more: boolean;
  /** Table rows written because a pick or result changed them. */
  readonly standingsChanged: number;
}

/**
 * The reveal job (#35). Safe to run as often as wanted; each step only does what's left:
 *
 * 1. Locks every round whose deadline has passed, recording the deadline.
 * 2. Opens sealed picks whose drand round is out, oldest round first and at most `batch` of them,
 *    and saves their sides. Later runs open the rest.
 * 3. Works out again the tables of pools that something changed for (a pick opened, a round
 *    locked, a result or match status changed, a player joined or left), from the earliest round
 *    that changed, and saves the rows that changed. That's how a corrected or late result moves
 *    the table.
 */
export const revealAndScore = async ({
  db,
  timelock,
  chain,
  now,
  batch = REVEAL_BATCH,
}: {
  readonly db: Database;
  readonly timelock: Timelock;
  readonly chain: DrandChain;
  readonly now: Date;
  /** A seam for tests. */
  readonly batch?: number;
}): Promise<RevealRun> => {
  const locked = await lockDueRounds(db, now);

  const revealed: { id: string; side: Side }[] = [];
  const invalid: string[] = [];
  let failed = 0;
  // One more than the batch, to know whether any are left.
  const openable = await listOpenablePicks(db, latestRound(chain, now), batch + 1);
  for (const pick of openable.slice(0, batch)) {
    try {
      revealed.push({ id: pick.id, side: await openPick(timelock, pick.ciphertext, pick) });
    } catch (error) {
      if (error instanceof SealedPickError) invalid.push(pick.id);
      // Only possible if the clock and the chain disagree; it opens on a later run.
      else if (error instanceof TooEarlyError) continue;
      else {
        failed += 1;
        console.error(
          'A sealed pick could not be opened',
          error instanceof Error ? error.name : '',
        );
      }
    }
  }
  const saved = await saveRevealedPicks(db, revealed, now);
  await discardInvalidPicks(db, invalid);
  if (invalid.length > 0) {
    // Ids only: never anything that could say what a pick was.
    console.warn('Discarded sealed picks that belong to another row', invalid);
  }

  const standingsChanged = await rescoreChangedPools(db);

  return {
    locked: locked.length,
    revealed: saved,
    discarded: invalid.length,
    failed,
    more: openable.length > batch,
    standingsChanged,
  };
};

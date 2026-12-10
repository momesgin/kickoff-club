import {
  computeStandings,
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
  listPoolsToScore,
  loadPoolScoring,
  lockDueRounds,
  saveRevealedPicks,
  saveStandings,
  type Database,
} from '@kickoff/db';

export interface RevealRun {
  /** Rounds whose deadline was recorded in this run. */
  readonly locked: number;
  readonly revealed: number;
  /** Picks that opened to another player's or match's row, or to nothing we wrote. */
  readonly discarded: number;
  /** Picks that couldn't be opened yet (drand unreachable); the next run tries again. */
  readonly failed: number;
  /** Table rows written because a pick or result changed them. */
  readonly standingsChanged: number;
}

/**
 * The reveal job (#35). Safe to run as often as wanted; each step only does what's left:
 *
 * 1. Locks every round whose deadline has passed, recording the deadline.
 * 2. Opens every sealed pick whose drand round is out and saves its side.
 * 3. Works out every pool's table again from the picks and results, and saves the rows that
 *    changed. That's how a corrected or late result moves the table.
 */
export const revealAndScore = async ({
  db,
  timelock,
  chain,
  now,
}: {
  readonly db: Database;
  readonly timelock: Timelock;
  readonly chain: DrandChain;
  readonly now: Date;
}): Promise<RevealRun> => {
  const locked = await lockDueRounds(db, now);

  const revealed: { id: string; side: Side }[] = [];
  const invalid: string[] = [];
  let failed = 0;
  for (const pick of await listOpenablePicks(db, latestRound(chain, now))) {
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

  let standingsChanged = 0;
  for (const poolId of await listPoolsToScore(db)) {
    const input = await loadPoolScoring(db, poolId);
    if (input === null) continue;
    standingsChanged += await saveStandings(db, poolId, computeStandings(input));
  }

  return {
    locked: locked.length,
    revealed: saved,
    discarded: invalid.length,
    failed,
    standingsChanged,
  };
};

import { roundDeadline } from '@kickoff/core';
import { and, eq, inArray, isNotNull, isNull, lte } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';

import type { Database } from '../database.ts';

/**
 * Records the deadline of every round whose deadline has passed and that isn't locked yet, and
 * returns their ids. From then on the round stays locked even if its first match is postponed.
 */
export const lockDueRounds = async (db: Database, now: Date): Promise<string[]> => {
  const started = await db
    .selectDistinct({ roundId: matches.roundId })
    .from(matches)
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .where(and(isNull(rounds.lockedAt), lte(matches.kickoffAt, now)));
  if (started.length === 0) return [];

  const rows = await db
    .select({ roundId: matches.roundId, kickoffAt: matches.kickoffAt, status: matches.status })
    .from(matches)
    .where(
      inArray(
        matches.roundId,
        started.map((r) => r.roundId),
      ),
    );

  const locked: string[] = [];
  for (const { roundId } of started) {
    const deadline = roundDeadline(rows.filter((row) => row.roundId === roundId));
    if (deadline === null || deadline > now) continue;
    const [saved] = await db
      .update(rounds)
      .set({ lockedAt: deadline })
      // Only the first run to get here records it.
      .where(and(eq(rounds.id, roundId), isNull(rounds.lockedAt)))
      .returning({ id: rounds.id });
    if (saved) locked.push(saved.id);
  }
  return locked;
};

/** A pick still sealed, whose drand round is already published. */
export interface SealedPickRow {
  readonly id: string;
  readonly membershipId: string;
  readonly matchId: string;
  readonly ciphertext: string;
  readonly drandRound: number;
}

/**
 * Sealed picks that can be opened: their drand round is at or below `publishedRound`, the latest
 * round out at the time of the call. Reads ciphertexts only; nothing here can read a pick.
 */
export const listOpenablePicks = async (
  db: Database,
  publishedRound: number,
): Promise<SealedPickRow[]> => {
  const rows = await db
    .select({
      id: picks.id,
      membershipId: picks.membershipId,
      matchId: picks.matchId,
      ciphertext: picks.ciphertext,
      drandRound: picks.drandRound,
    })
    .from(picks)
    .where(
      and(
        isNull(picks.side),
        isNotNull(picks.ciphertext),
        isNotNull(picks.drandRound),
        lte(picks.drandRound, publishedRound),
      ),
    );
  // The where clause above rules the nulls out; this narrows the types to match.
  return rows.flatMap(({ ciphertext, drandRound, ...row }) =>
    ciphertext === null || drandRound === null ? [] : [{ ...row, ciphertext, drandRound }],
  );
};

/**
 * Saves opened picks. A pick that is already revealed is left as it is, so two overlapping runs
 * write each pick once.
 */
export const saveRevealedPicks = async (
  db: Database,
  revealed: readonly { readonly id: string; readonly side: 'home' | 'draw' | 'away' }[],
  now: Date,
): Promise<number> => {
  let saved = 0;
  for (const pick of revealed) {
    const rows = await db
      .update(picks)
      .set({ side: pick.side, revealedAt: now })
      .where(and(eq(picks.id, pick.id), isNull(picks.side)))
      .returning({ id: picks.id });
    saved += rows.length;
  }
  return saved;
};

/**
 * Removes sealed picks that opened to something other than the row they were stored in (copied
 * from another player or match) or to nothing we wrote. They score as no pick.
 */
export const discardInvalidPicks = async (db: Database, ids: readonly string[]): Promise<void> => {
  if (ids.length === 0) return;
  await db.delete(picks).where(and(inArray(picks.id, [...ids]), isNull(picks.side)));
};

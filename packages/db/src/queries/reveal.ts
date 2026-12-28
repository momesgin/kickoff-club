import { roundWindow } from '@kickoff/core';
import { and, asc, eq, exists, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';

import type { Database } from '../database.ts';

/**
 * Whether a round has closed by the deadline its saved picks are sealed to but isn't locked yet.
 * After a postponement that can be hours before the next match, when nothing else runs the reveal
 * job (#641).
 */
export const hasRoundToLock = async (db: Database, now: Date): Promise<boolean> => {
  const [round] = await db
    .select({ id: rounds.id })
    .from(rounds)
    .where(and(isNull(rounds.lockedAt), lte(rounds.closesBy, now)))
    .limit(1);
  return round !== undefined;
};

/**
 * Records the deadline of every round whose deadline has passed and that isn't locked yet, and
 * returns their ids. From then on the round stays locked even if its first match is postponed.
 * A round with saved picks is due at the deadline they are sealed to, even when none of its
 * matches kicks off then any more (#641).
 */
export const lockDueRounds = async (db: Database, now: Date): Promise<string[]> => {
  const started = await db
    .select({ roundId: rounds.id, lockedAt: rounds.lockedAt, closesBy: rounds.closesBy })
    .from(rounds)
    .where(
      and(
        isNull(rounds.lockedAt),
        or(
          lte(rounds.closesBy, now),
          exists(
            db
              .select({ id: matches.id })
              .from(matches)
              .where(and(eq(matches.roundId, rounds.id), lte(matches.kickoffAt, now))),
          ),
        ),
      ),
    );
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
  for (const { roundId, ...record } of started) {
    const window = roundWindow(
      rows.filter((row) => row.roundId === roundId),
      now,
      record,
    );
    if (window.state !== 'locked') continue;
    const [saved] = await db
      .update(rounds)
      .set({ lockedAt: window.deadline })
      // Only the first run to get here records it.
      .where(and(eq(rounds.id, roundId), isNull(rounds.lockedAt)))
      .returning({ id: rounds.id });
    if (saved) locked.push(saved.id);
  }
  return locked;
};

/** One part of a pick still sealed (the tap or the score), whose drand round is published. */
export interface SealedPickRow {
  readonly id: string;
  readonly userId: string;
  readonly matchId: string;
  readonly part: 'tap' | 'score';
  readonly ciphertext: string;
  readonly drandRound: number;
}

/**
 * Up to `limit` sealed parts of picks that can be opened, taps and scores together: their drand
 * round is at or below `publishedRound`, the latest round out at the time of the call. Only picks of
 * locked rounds, so nothing opens while a round can still be picked (#641). The oldest drand
 * rounds come first, so a round's picks finish opening before the next round's start.
 * Reads ciphertexts only; nothing here can read a pick.
 */
export const listOpenablePicks = async (
  db: Database,
  publishedRound: number,
  limit: number,
): Promise<SealedPickRow[]> => {
  const taps = db
    .select({
      id: picks.id,
      userId: picks.userId,
      matchId: picks.matchId,
      part: sql<'tap' | 'score'>`'tap'`.as('part'),
      ciphertext: sql<string>`${picks.sideCiphertext}`.as('ciphertext'),
      drandRound: sql<number>`${picks.sideDrandRound}`.mapWith(Number).as('drand_round'),
    })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .where(
      and(
        isNotNull(rounds.lockedAt),
        isNull(picks.side),
        isNotNull(picks.sideCiphertext),
        lte(picks.sideDrandRound, publishedRound),
      ),
    )
    .orderBy(asc(picks.sideDrandRound), asc(picks.id))
    .limit(limit);
  const scores = db
    .select({
      id: picks.id,
      userId: picks.userId,
      matchId: picks.matchId,
      part: sql<'tap' | 'score'>`'score'`.as('part'),
      ciphertext: sql<string>`${picks.scoreCiphertext}`.as('ciphertext'),
      drandRound: sql<number>`${picks.scoreDrandRound}`.mapWith(Number).as('drand_round'),
    })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(rounds, eq(rounds.id, matches.roundId))
    .where(
      and(
        isNotNull(rounds.lockedAt),
        isNull(picks.homeGoals),
        isNotNull(picks.scoreCiphertext),
        lte(picks.scoreDrandRound, publishedRound),
      ),
    )
    .orderBy(asc(picks.scoreDrandRound), asc(picks.id))
    .limit(limit);
  // Each half uses its own queue index and stops at `limit`; the two are merged here.
  const rows = [...(await taps), ...(await scores)];
  return rows
    .sort((a, b) => a.drandRound - b.drandRound || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, limit);
};

/** An opened part of a pick, to save. */
export type RevealedPick =
  | { readonly id: string; readonly part: 'tap'; readonly tap: 'home' | 'away' }
  | {
      readonly id: string;
      readonly part: 'score';
      readonly score: { readonly home: number; readonly away: number };
    };

// Three parameters a part at most, well under Postgres's 65,535 a statement.
const SAVE_CHUNK = 10_000;

/**
 * Saves opened parts of picks, many to a statement. A part that is already revealed is left as
 * it is, so two overlapping runs write each part once. Returns how many parts were saved.
 */
export const saveRevealedPicks = async (
  db: Database,
  revealed: readonly RevealedPick[],
  now: Date,
): Promise<number> => {
  let saved = 0;
  const taps = revealed.flatMap((pick) => (pick.part === 'tap' ? [pick] : []));
  const scores = revealed.flatMap((pick) => (pick.part === 'score' ? [pick] : []));
  for (let start = 0; start < taps.length; start += SAVE_CHUNK) {
    const opened = sql.join(
      taps
        .slice(start, start + SAVE_CHUNK)
        .map((pick) => sql`(${pick.id}::uuid, ${pick.tap}::match_side)`),
      sql`, `,
    );
    const rows = await db
      .update(picks)
      .set({ side: sql`opened.side`, sideRevealedAt: now })
      .from(sql`(values ${opened}) as opened(id, side)`)
      .where(and(sql`${picks.id} = opened.id`, isNull(picks.side)))
      .returning({ id: picks.id });
    saved += rows.length;
  }
  for (let start = 0; start < scores.length; start += SAVE_CHUNK) {
    const opened = sql.join(
      scores
        .slice(start, start + SAVE_CHUNK)
        .map((pick) => sql`(${pick.id}::uuid, ${pick.score.home}::int, ${pick.score.away}::int)`),
      sql`, `,
    );
    const rows = await db
      .update(picks)
      .set({ homeGoals: sql`opened.home`, awayGoals: sql`opened.away`, scoreRevealedAt: now })
      .from(sql`(values ${opened}) as opened(id, home, away)`)
      .where(and(sql`${picks.id} = opened.id`, isNull(picks.homeGoals)))
      .returning({ id: picks.id });
    saved += rows.length;
  }
  return saved;
};

/**
 * Removes sealed parts of picks that opened to something other than the row and part they were
 * stored in (copied from another player, match or part) or to nothing we wrote. They score as no
 * pick. A row left with no part at all goes.
 */
export const discardInvalidPicks = async (
  db: Database,
  invalid: readonly { readonly id: string; readonly part: 'tap' | 'score' }[],
): Promise<void> => {
  const tapIds = invalid.filter((p) => p.part === 'tap').map((p) => p.id);
  const scoreIds = invalid.filter((p) => p.part === 'score').map((p) => p.id);
  if (tapIds.length === 0 && scoreIds.length === 0) return;
  await db.transaction(async (tx) => {
    const ids = [...tapIds, ...scoreIds];
    // A part going may leave the row with nothing; delete those rows first, so the check holds.
    await tx
      .delete(picks)
      .where(
        and(
          inArray(picks.id, ids),
          sql`(${picks.side} is null and (${picks.sideCiphertext} is null or ${picks.id} = any(${sql.param(tapIds)}::uuid[])))`,
          sql`(${picks.homeGoals} is null and (${picks.scoreCiphertext} is null or ${picks.id} = any(${sql.param(scoreIds)}::uuid[])))`,
        ),
      );
    if (tapIds.length > 0) {
      await tx
        .update(picks)
        .set({ sideCiphertext: null, sideDrandRound: null })
        .where(and(inArray(picks.id, tapIds), isNull(picks.side)));
    }
    if (scoreIds.length > 0) {
      await tx
        .update(picks)
        .set({ scoreCiphertext: null, scoreDrandRound: null })
        .where(and(inArray(picks.id, scoreIds), isNull(picks.homeGoals)));
    }
  });
};

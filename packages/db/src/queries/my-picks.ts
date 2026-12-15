import { roundWindow, type MatchStatus, type RoundWindow } from '@kickoff/core';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/**
 * The pools a person plays in, with what the picks page needs to know about each (its scoring
 * rules too, for the rules sheet, #261). Also the
 * competition's slug and the version of the pool's uploaded logo (null for the competition's
 * default), for the logo next to the pool's name.
 */
export const listPlayerPools = async (db: Database, userId: string) => {
  const rows = await db
    .select({
      membershipId: memberships.id,
      role: memberships.role,
      poolId: pools.id,
      poolName: pools.name,
      prizeNote: pools.prizeNote,
      seasonId: pools.seasonId,
      roundLabel: competitions.roundLabel,
      competitionSlug: competitions.slug,
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      missedPickPoints: poolRules.missedPickPoints,
      logoUpdatedAt: poolLogos.updatedAt,
    })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .leftJoin(poolLogos, eq(poolLogos.poolId, pools.id))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')))
    .orderBy(asc(sql`lower(${pools.name})`), asc(pools.id));
  return rows.map(({ logoUpdatedAt, ...row }) => ({
    ...row,
    logoVersion: logoUpdatedAt === null ? null : String(logoUpdatedAt.getTime()),
  }));
};

export type PlayerPool = Awaited<ReturnType<typeof listPlayerPools>>[number];

/**
 * Who a pick receipt goes to and what it is about: the player's address, time zone and receipt
 * setting, the pool's name and the round's label and number. Null unless the membership is the
 * person's own, still active, and the round belongs to the pool's season.
 */
export const findReceiptContext = async (
  db: Database,
  { userId, membershipId, roundId }: { userId: string; membershipId: string; roundId: string },
) => {
  const [row] = await db
    .select({
      email: users.email,
      timeZone: users.timeZone,
      receiptEmails: users.receiptEmails,
      poolId: pools.id,
      poolName: pools.name,
      roundLabel: competitions.roundLabel,
      roundNumber: rounds.number,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .innerJoin(rounds, and(eq(rounds.id, roundId), eq(rounds.seasonId, seasons.id)))
    .where(
      and(
        eq(memberships.id, membershipId),
        eq(memberships.userId, userId),
        eq(memberships.status, 'active'),
      ),
    );
  return row ?? null;
};

/**
 * The round to pick now: the open round with the earliest deadline. Between rounds, when none is
 * open, the one that locked most recently, so the page shows the picks that are in. Null for a
 * season with no fixtures yet.
 */
export const findCurrentRound = async (
  db: Database,
  seasonId: string,
  now: Date,
): Promise<{ id: string; number: number; window: RoundWindow } | null> => {
  const rows = await db
    .select({
      roundId: rounds.id,
      number: rounds.number,
      lockedAt: rounds.lockedAt,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
    })
    .from(rounds)
    .innerJoin(matches, eq(matches.roundId, rounds.id))
    .where(eq(rounds.seasonId, seasonId));

  const byRound = new Map<
    string,
    { number: number; lockedAt: Date | null; matches: { kickoffAt: Date; status: MatchStatus }[] }
  >();
  for (const row of rows) {
    const round = byRound.get(row.roundId) ?? {
      number: row.number,
      lockedAt: row.lockedAt,
      matches: [],
    };
    round.matches.push({ kickoffAt: row.kickoffAt, status: row.status });
    byRound.set(row.roundId, round);
  }

  interface Candidate {
    id: string;
    number: number;
    window: RoundWindow;
    deadline: number;
  }
  let open: Candidate | null = null as Candidate | null;
  let locked: Candidate | null = null as Candidate | null;
  for (const [id, round] of byRound) {
    const window = roundWindow(round.matches, now, round.lockedAt);
    if (window.state === 'empty') continue;
    const candidate: Candidate = {
      id,
      number: round.number,
      window,
      deadline: window.deadline.getTime(),
    };
    if (window.state === 'open') {
      if (open === null || candidate.deadline < open.deadline) open = candidate;
    } else if (locked === null || candidate.deadline > locked.deadline) {
      locked = candidate;
    }
  }
  const chosen = open ?? locked;
  return chosen === null ? null : { id: chosen.id, number: chosen.number, window: chosen.window };
};

/**
 * A player's picks for a round, as the server knows them: whether each match has a sealed pick,
 * and the side only once it has been revealed after the deadline.
 */
export const listMyRoundPicks = (db: Database, membershipId: string, roundId: string) =>
  db
    .select({ matchId: picks.matchId, side: picks.side, updatedAt: picks.updatedAt })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .where(and(eq(picks.membershipId, membershipId), eq(matches.roundId, roundId)));

/**
 * How many matches a player has picked in each of several rounds, one membership and round per
 * pool, in one query for Your pools (#415). Keyed by `membershipId:roundId`; a pair with no
 * picks is left out.
 */
export const countMyRoundPicks = async (
  db: Database,
  pairs: readonly { membershipId: string; roundId: string }[],
): Promise<ReadonlyMap<string, number>> => {
  if (pairs.length === 0) return new Map();
  const wanted = new Set(pairs.map(({ membershipId, roundId }) => `${membershipId}:${roundId}`));
  const rows = await db
    .select({ membershipId: picks.membershipId, roundId: matches.roundId, picked: count() })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .where(
      and(
        inArray(picks.membershipId, [...new Set(pairs.map((pair) => pair.membershipId))]),
        inArray(matches.roundId, [...new Set(pairs.map((pair) => pair.roundId))]),
      ),
    )
    .groupBy(picks.membershipId, matches.roundId);
  return new Map(
    rows
      .map(({ membershipId, roundId, picked }) => [`${membershipId}:${roundId}`, picked] as const)
      .filter(([key]) => wanted.has(key)),
  );
};

export interface SealedPicksInput {
  readonly membershipId: string;
  readonly roundId: string;
  readonly picks: readonly { matchId: string; ciphertext: string; drandRound: number }[];
  /** Server time of the request. Passed in so tests are deterministic. */
  readonly now: Date;
}

export type SavePicksResult =
  | {
      readonly status: 'saved';
      readonly saved: number;
      /** Matches in the round the player now has a pick for, from any device. */
      readonly heldMatchIds: readonly string[];
      /** Every match that can still be picked has a pick. */
      readonly complete: boolean;
    }
  | { readonly status: 'locked' }
  | { readonly status: 'invalid'; readonly reason: string };

/**
 * Stores a player's sealed picks for a round, all or nothing. Refuses them all once the round's
 * deadline (its first kickoff) has passed, a match that isn't in the round or isn't scheduled,
 * and a membership that isn't active. Never overwrites a revealed pick.
 *
 * Says which matches the player now holds a pick for, from any device, and whether that covers
 * every match that can still be picked, so the page can show "all saved" and the receipt email
 * can wait until then.
 *
 * The round's matches are read with a share lock, so a kickoff or status change can't land
 * between the deadline check and the write.
 */
export const saveSealedPicks = async (
  db: Database,
  input: SealedPicksInput,
): Promise<SavePicksResult> =>
  db.transaction(async (tx) => {
    const [membership] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.id, input.membershipId), eq(memberships.status, 'active')));
    if (!membership) return { status: 'invalid', reason: 'Not an active member of this pool.' };

    const [round] = await tx
      .select({ lockedAt: rounds.lockedAt })
      .from(rounds)
      .where(eq(rounds.id, input.roundId))
      .for('share');
    const roundMatches = await tx
      .select({ id: matches.id, kickoffAt: matches.kickoffAt, status: matches.status })
      .from(matches)
      .where(eq(matches.roundId, input.roundId))
      .for('share');
    // A round the reveal job has locked stays locked, even if its first match moved later.
    const lockedAt = round?.lockedAt ?? null;
    if (roundWindow(roundMatches, input.now, lockedAt).state !== 'open')
      return { status: 'locked' };

    const pickable = new Set(roundMatches.filter((m) => m.status === 'scheduled').map((m) => m.id));
    const matchIds = input.picks.map((p) => p.matchId);
    if (new Set(matchIds).size !== matchIds.length) {
      return { status: 'invalid', reason: 'A match was picked twice.' };
    }
    if (matchIds.some((id) => !pickable.has(id))) {
      return { status: 'invalid', reason: 'A pick is for a match that can’t be picked.' };
    }

    if (matchIds.length > 0) {
      const revealed = await tx
        .select({ matchId: picks.matchId })
        .from(picks)
        .where(
          and(
            eq(picks.membershipId, input.membershipId),
            inArray(picks.matchId, matchIds),
            sql`${picks.revealedAt} is not null`,
          ),
        );
      if (revealed.length > 0) return { status: 'locked' };

      await tx
        .insert(picks)
        .values(
          input.picks.map((p) => ({
            membershipId: input.membershipId,
            matchId: p.matchId,
            ciphertext: p.ciphertext,
            drandRound: p.drandRound,
            createdAt: input.now,
            updatedAt: input.now,
          })),
        )
        .onConflictDoUpdate({
          target: [picks.membershipId, picks.matchId],
          set: {
            ciphertext: sql`excluded.ciphertext`,
            drandRound: sql`excluded.drand_round`,
            updatedAt: input.now,
          },
        });
    }

    const held =
      pickable.size === 0
        ? []
        : await tx
            .select({ matchId: picks.matchId })
            .from(picks)
            .where(
              and(
                eq(picks.membershipId, input.membershipId),
                inArray(picks.matchId, [...pickable]),
              ),
            );
    const heldMatchIds = held.map((row) => row.matchId);
    return {
      status: 'saved',
      saved: matchIds.length,
      heldMatchIds,
      complete: pickable.size > 0 && heldMatchIds.length === pickable.size,
    };
  });

import { roundWindow, type MatchStatus, type RoundWindow } from '@kickoff/core';
import { and, asc, count, eq, inArray, sql } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';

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
      poolKind: pools.kind,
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
 * and the side only once it has been revealed after the deadline. One pick counts in all the
 * player's pools (#445).
 */
export const listMyRoundPicks = (db: Database, userId: string, roundId: string) =>
  db
    .select({ matchId: picks.matchId, side: picks.side, updatedAt: picks.updatedAt })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .where(and(eq(picks.userId, userId), eq(matches.roundId, roundId)));

/**
 * When the player joined their first home-draw-away pool of a season, or null when they are in
 * none. A pick saved before then was made with only Home and Away to choose from (#445).
 */
export const findFirstDrawJoin = async (
  db: Database,
  userId: string,
  seasonId: string,
): Promise<Date | null> => {
  const rows = await db
    .select({ joinedAt: memberships.joinedAt, createdAt: memberships.createdAt })
    .from(memberships)
    .innerJoin(pools, eq(pools.id, memberships.poolId))
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .where(
      and(
        eq(memberships.userId, userId),
        eq(memberships.status, 'active'),
        eq(pools.seasonId, seasonId),
        eq(poolRules.pickStyle, 'home_draw_away'),
      ),
    );
  const times = rows.map((row) => (row.joinedAt ?? row.createdAt).getTime());
  return times.length === 0 ? null : new Date(Math.min(...times));
};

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
    .select({ membershipId: memberships.id, roundId: matches.roundId, picked: count() })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.userId, picks.userId))
    .where(
      and(
        inArray(memberships.id, [...new Set(pairs.map((pair) => pair.membershipId))]),
        inArray(matches.roundId, [...new Set(pairs.map((pair) => pair.roundId))]),
      ),
    )
    .groupBy(memberships.id, matches.roundId);
  return new Map(
    rows
      .map(({ membershipId, roundId, picked }) => [`${membershipId}:${roundId}`, picked] as const)
      .filter(([key]) => wanted.has(key)),
  );
};

export interface SealedPicksInput {
  readonly userId: string;
  readonly roundId: string;
  readonly picks: readonly { matchId: string; ciphertext: string; drandRound: number }[];
  /** Server time of the request. Passed in so tests are deterministic. */
  readonly now: Date;
}

export type SavePicksResult =
  | {
      readonly status: 'saved';
      readonly saved: number;
      /** Matches that can still be picked that the player now has a pick for, from any device. */
      readonly heldMatchIds: readonly string[];
    }
  | { readonly status: 'locked' }
  | { readonly status: 'invalid'; readonly reason: string };

/**
 * Stores a player's sealed picks for a round, all or nothing. One pick counts in every pool the
 * player is in (#445). Refuses them all once the round's deadline (its first kickoff) has passed,
 * a match that isn't in the round or isn't scheduled, and a player with no active membership in a
 * pool of the round's season. Never overwrites a revealed pick.
 *
 * Says which matches that can still be picked the player now holds a pick for, from any device,
 * so the page can show when every pick is saved.
 *
 * The round's matches are read with a share lock, so a kickoff or status change can't land
 * between the deadline check and the write.
 */
export const saveSealedPicks = async (
  db: Database,
  input: SealedPicksInput,
): Promise<SavePicksResult> =>
  db.transaction(async (tx) => {
    const [round] = await tx
      .select({ lockedAt: rounds.lockedAt, seasonId: rounds.seasonId })
      .from(rounds)
      .where(eq(rounds.id, input.roundId))
      .for('share');
    const [membership] = round
      ? await tx
          .select({ id: memberships.id })
          .from(memberships)
          .innerJoin(pools, eq(pools.id, memberships.poolId))
          .where(
            and(
              eq(memberships.userId, input.userId),
              eq(memberships.status, 'active'),
              eq(pools.seasonId, round.seasonId),
            ),
          )
          .limit(1)
      : [];
    if (!membership) return { status: 'invalid', reason: 'Not an active member of a league.' };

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
            eq(picks.userId, input.userId),
            inArray(picks.matchId, matchIds),
            sql`${picks.revealedAt} is not null`,
          ),
        );
      if (revealed.length > 0) return { status: 'locked' };

      await tx
        .insert(picks)
        .values(
          input.picks.map((p) => ({
            userId: input.userId,
            matchId: p.matchId,
            ciphertext: p.ciphertext,
            drandRound: p.drandRound,
            createdAt: input.now,
            updatedAt: input.now,
          })),
        )
        .onConflictDoUpdate({
          target: [picks.userId, picks.matchId],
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
            .where(and(eq(picks.userId, input.userId), inArray(picks.matchId, [...pickable])));
    return {
      status: 'saved',
      saved: matchIds.length,
      heldMatchIds: held.map((row) => row.matchId),
    };
  });

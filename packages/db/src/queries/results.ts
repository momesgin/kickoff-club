import { and, asc, count, eq, isNotNull } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';
import type { MatchStatus, Side } from '@kickoff/core';

/** A season's rounds in order, each with its matches' kickoffs and statuses. */
export const listSeasonRounds = async (
  db: Database,
  seasonId: string,
): Promise<
  {
    id: string;
    number: number;
    lockedAt: Date | null;
    matches: { kickoffAt: Date; status: MatchStatus }[];
  }[]
> => {
  const rows = await db
    .select({
      id: rounds.id,
      number: rounds.number,
      lockedAt: rounds.lockedAt,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
    })
    .from(rounds)
    .innerJoin(matches, eq(matches.roundId, rounds.id))
    .where(eq(rounds.seasonId, seasonId))
    .orderBy(asc(rounds.number), asc(matches.kickoffAt));

  const byId = new Map<
    string,
    {
      id: string;
      number: number;
      lockedAt: Date | null;
      matches: { kickoffAt: Date; status: MatchStatus }[];
    }
  >();
  for (const row of rows) {
    const round = byId.get(row.id) ?? {
      id: row.id,
      number: row.number,
      lockedAt: row.lockedAt,
      matches: [],
    };
    round.matches.push({ kickoffAt: row.kickoffAt, status: row.status });
    byId.set(row.id, round);
  }
  return [...byId.values()];
};

export type SeasonRound = Awaited<ReturnType<typeof listSeasonRounds>>[number];

/**
 * How a pool's active players picked each match of a round: one row per match and side. Only
 * revealed picks count, so nothing shows before the deadline.
 */
export const listRoundPickSplits = async (
  db: Database,
  poolId: string,
  roundId: string,
): Promise<{ matchId: string; side: Side; players: number }[]> => {
  const rows = await db
    .select({ matchId: picks.matchId, side: picks.side, players: count() })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.id, picks.membershipId))
    .where(
      and(
        eq(matches.roundId, roundId),
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        isNotNull(picks.side),
      ),
    )
    .groupBy(picks.matchId, picks.side);
  return rows.flatMap((row) =>
    row.side === null ? [] : [{ matchId: row.matchId, side: row.side, players: row.players }],
  );
};

/**
 * Every active player's revealed picks in a round, for the Everyone's picks grid. Sealed picks
 * have no side yet, so they never show.
 */
export const listRoundPicks = async (
  db: Database,
  poolId: string,
  roundId: string,
): Promise<{ membershipId: string; matchId: string; side: Side }[]> => {
  const rows = await db
    .select({ membershipId: picks.membershipId, matchId: picks.matchId, side: picks.side })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.id, picks.membershipId))
    .where(
      and(
        eq(matches.roundId, roundId),
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        isNotNull(picks.side),
      ),
    );
  return rows.flatMap((row) => (row.side === null ? [] : [{ ...row, side: row.side }]));
};

/** The rounds of a pool that hold imported picks (#45), by id, so they can be labelled. */
export const listImportedRounds = async (db: Database, poolId: string): Promise<string[]> => {
  const rows = await db
    .selectDistinct({ roundId: matches.roundId })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.id, picks.membershipId))
    .where(and(eq(memberships.poolId, poolId), eq(picks.source, 'import')));
  return rows.map((row) => row.roundId);
};

/**
 * A pool's table rows for every scored round, with each player's name: their account name, or
 * the name an import gave them before they joined. A round has rows once its picks are all
 * revealed.
 */
export const listPoolStandings = (db: Database, poolId: string) =>
  db
    .select({
      roundId: roundStandings.roundId,
      roundNumber: rounds.number,
      membershipId: roundStandings.membershipId,
      userId: memberships.userId,
      name: users.name,
      placeholderName: memberships.placeholderName,
      roundPoints: roundStandings.roundPoints,
      correct: roundStandings.correct,
      wrong: roundStandings.wrong,
      missed: roundStandings.missed,
      totalPoints: roundStandings.totalPoints,
      rank: roundStandings.rank,
      updatedAt: roundStandings.updatedAt,
    })
    .from(roundStandings)
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(roundStandings.poolId, poolId), eq(memberships.status, 'active')))
    .orderBy(
      asc(roundStandings.roundId),
      asc(roundStandings.rank),
      asc(memberships.createdAt),
      asc(memberships.id),
    );

export type PoolStanding = Awaited<ReturnType<typeof listPoolStandings>>[number];

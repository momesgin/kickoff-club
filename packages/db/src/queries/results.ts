import { readPick } from '@kickoff/core';
import { and, asc, count, eq, isNotNull } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';
import type { MatchStatus, PickStyle, Side } from '@kickoff/core';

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

/** The pick style a pool reads its players' picks with: a home/away pool reads a draw as away. */
const loadPickStyle = async (db: Database, poolId: string): Promise<PickStyle> => {
  const [rules] = await db
    .select({ pickStyle: poolRules.pickStyle })
    .from(poolRules)
    .where(eq(poolRules.poolId, poolId));
  return rules?.pickStyle ?? 'home_draw_away';
};

/**
 * How a pool's active players picked each match of a round: one row per match and side. Only
 * revealed picks count, so nothing shows before the deadline. A pick is shared by all the
 * player's pools (#445), and a home/away pool reads a draw pick as away.
 */
export const listRoundPickSplits = async (
  db: Database,
  poolId: string,
  roundId: string,
): Promise<{ matchId: string; side: Side; players: number }[]> => {
  const [pickStyle, rows] = await Promise.all([
    loadPickStyle(db, poolId),
    db
      .select({ matchId: picks.matchId, side: picks.side, players: count() })
      .from(picks)
      .innerJoin(matches, eq(matches.id, picks.matchId))
      .innerJoin(memberships, eq(memberships.userId, picks.userId))
      .where(
        and(
          eq(matches.roundId, roundId),
          eq(memberships.poolId, poolId),
          eq(memberships.status, 'active'),
          isNotNull(picks.side),
        ),
      )
      .groupBy(picks.matchId, picks.side),
  ]);
  const splits = new Map<string, { matchId: string; side: Side; players: number }>();
  for (const row of rows) {
    if (row.side === null) continue;
    const side = readPick(pickStyle, row.side);
    const key = `${row.matchId}:${side}`;
    const split = splits.get(key);
    if (split) split.players += row.players;
    else splits.set(key, { matchId: row.matchId, side, players: row.players });
  }
  return [...splits.values()];
};

/**
 * Every active player's revealed picks in a round, for the Everyone's picks grid. Sealed picks
 * have no side yet, so they never show. A home/away pool reads a draw pick as away (#445).
 */
export const listRoundPicks = async (
  db: Database,
  poolId: string,
  roundId: string,
): Promise<{ membershipId: string; matchId: string; side: Side }[]> => {
  const [pickStyle, rows] = await Promise.all([
    loadPickStyle(db, poolId),
    db
      .select({ membershipId: memberships.id, matchId: picks.matchId, side: picks.side })
      .from(picks)
      .innerJoin(matches, eq(matches.id, picks.matchId))
      .innerJoin(memberships, eq(memberships.userId, picks.userId))
      .where(
        and(
          eq(matches.roundId, roundId),
          eq(memberships.poolId, poolId),
          eq(memberships.status, 'active'),
          isNotNull(picks.side),
        ),
      ),
  ]);
  return rows.flatMap((row) =>
    row.side === null ? [] : [{ ...row, side: readPick(pickStyle, row.side) }],
  );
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

/**
 * The player's own row in one round's table, in each league they are active in (#446): Results
 * shows the player's points in every league for the round. A league has no row until its picks
 * for the round are all revealed.
 */
export const listMyRoundStandings = (db: Database, userId: string, roundId: string) =>
  db
    .select({
      poolId: roundStandings.poolId,
      roundPoints: roundStandings.roundPoints,
      correct: roundStandings.correct,
      rank: roundStandings.rank,
      totalPoints: roundStandings.totalPoints,
    })
    .from(roundStandings)
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .where(
      and(
        eq(roundStandings.roundId, roundId),
        eq(memberships.userId, userId),
        eq(memberships.status, 'active'),
      ),
    );

export type MyRoundStanding = Awaited<ReturnType<typeof listMyRoundStandings>>[number];

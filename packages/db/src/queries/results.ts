import { outcomeOf } from '@kickoff/core';
import { and, asc, count, desc, eq, inArray, isNotNull, lte, max, or, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';
import type { MatchStatus, PickStyle, Score, Side } from '@kickoff/core';

/** A season's rounds in order, each with its matches' kickoffs and statuses. */
export const listSeasonRounds = async (
  db: Database,
  seasonId: string,
): Promise<
  {
    id: string;
    number: number;
    lockedAt: Date | null;
    closesBy: Date | null;
    matches: { kickoffAt: Date; status: MatchStatus }[];
  }[]
> => {
  const rows = await db
    .select({
      id: rounds.id,
      number: rounds.number,
      lockedAt: rounds.lockedAt,
      closesBy: rounds.closesBy,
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
      closesBy: Date | null;
      matches: { kickoffAt: Date; status: MatchStatus }[];
    }
  >();
  for (const row of rows) {
    const round = byId.get(row.id) ?? {
      id: row.id,
      number: row.number,
      lockedAt: row.lockedAt,
      closesBy: row.closesBy,
      matches: [],
    };
    round.matches.push({ kickoffAt: row.kickoffAt, status: row.status });
    byId.set(row.id, round);
  }
  return [...byId.values()];
};

export type SeasonRound = Awaited<ReturnType<typeof listSeasonRounds>>[number];

/** The pick style a league reads its players' picks with: the score, or the Home or Away tap. */
const loadPickStyle = async (db: Database, poolId: string): Promise<PickStyle> => {
  const [rules] = await db
    .select({ pickStyle: poolRules.pickStyle })
    .from(poolRules)
    .where(eq(poolRules.poolId, poolId));
  return rules?.pickStyle ?? 'score';
};

/** The part of a revealed pick a league reads, and the side it stands for. */
const readRevealed = (
  pickStyle: PickStyle,
  row: { side: Side | null; homeGoals: number | null; awayGoals: number | null },
): { side: Side; score: Score | null } | null => {
  if (pickStyle === 'home_away') return row.side === null ? null : { side: row.side, score: null };
  if (row.homeGoals === null || row.awayGoals === null) return null;
  const score = { home: row.homeGoals, away: row.awayGoals };
  return { side: outcomeOf(score), score };
};

/** Picks that hold the revealed part a league reads. */
const revealedFor = (pickStyle: PickStyle) =>
  pickStyle === 'home_away' ? isNotNull(picks.side) : isNotNull(picks.homeGoals);

/**
 * How a league's active players picked each match of a round: one row per match and side. Only
 * revealed picks count, so nothing shows before the deadline. A pick is shared by all the
 * player's leagues (#445): a score league counts each typed score by its result, a home/away
 * league counts the taps.
 */
export const listRoundPickSplits = async (
  db: Database,
  poolId: string,
  roundId: string,
): Promise<{ matchId: string; side: Side; players: number }[]> => {
  const pickStyle = await loadPickStyle(db, poolId);
  const rows = await db
    .select({
      matchId: picks.matchId,
      side: picks.side,
      homeGoals: picks.homeGoals,
      awayGoals: picks.awayGoals,
      players: count(),
    })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.userId, picks.userId))
    .where(
      and(
        eq(matches.roundId, roundId),
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        revealedFor(pickStyle),
      ),
    )
    .groupBy(picks.matchId, picks.side, picks.homeGoals, picks.awayGoals);
  const splits = new Map<string, { matchId: string; side: Side; players: number }>();
  for (const row of rows) {
    const read = readRevealed(pickStyle, row);
    if (read === null) continue;
    const key = `${row.matchId}:${read.side}`;
    const split = splits.get(key);
    if (split) split.players += row.players;
    else splits.set(key, { matchId: row.matchId, side: read.side, players: row.players });
  }
  return [...splits.values()];
};

/**
 * How many of a score league's active players typed each score, per match of a round (#497), for
 * the most picked scores on a big league's Picks tab. Only revealed scores count, so nothing shows
 * before the deadline. A home/away league reads taps, not scores, so it gets none.
 */
export const listRoundScoreCounts = async (
  db: Database,
  poolId: string,
  roundId: string,
): Promise<{ matchId: string; score: Score; players: number }[]> => {
  const pickStyle = await loadPickStyle(db, poolId);
  if (pickStyle !== 'score') return [];
  const rows = await db
    .select({
      matchId: picks.matchId,
      homeGoals: picks.homeGoals,
      awayGoals: picks.awayGoals,
      players: count(),
    })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.userId, picks.userId))
    .where(
      and(
        eq(matches.roundId, roundId),
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        revealedFor(pickStyle),
      ),
    )
    .groupBy(picks.matchId, picks.homeGoals, picks.awayGoals);
  return rows.flatMap((row) =>
    row.homeGoals === null || row.awayGoals === null
      ? []
      : [
          {
            matchId: row.matchId,
            score: { home: row.homeGoals, away: row.awayGoals },
            players: row.players,
          },
        ],
  );
};

/**
 * Active players' revealed picks in a round, for the Everyone's picks grid: everyone's, or only
 * the players given (the rows of one page, #449). Sealed picks have no value yet, so they never
 * show. A score league reads the score (and `side` is its result), a home/away league the tap.
 */
export const listRoundPicks = async (
  db: Database,
  poolId: string,
  roundId: string,
  membershipIds?: readonly string[],
): Promise<{ membershipId: string; matchId: string; side: Side; score: Score | null }[]> => {
  if (membershipIds?.length === 0) return [];
  const pickStyle = await loadPickStyle(db, poolId);
  const rows = await db
    .select({
      membershipId: memberships.id,
      matchId: picks.matchId,
      side: picks.side,
      homeGoals: picks.homeGoals,
      awayGoals: picks.awayGoals,
    })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.userId, picks.userId))
    .where(
      and(
        eq(matches.roundId, roundId),
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        revealedFor(pickStyle),
        membershipIds === undefined ? undefined : inArray(memberships.id, [...membershipIds]),
      ),
    );
  return rows.flatMap((row) => {
    const read = readRevealed(pickStyle, row);
    return read === null ? [] : [{ membershipId: row.membershipId, matchId: row.matchId, ...read }];
  });
};

const active = (poolId: string, roundId?: string) =>
  and(
    eq(roundStandings.poolId, poolId),
    eq(memberships.status, 'active'),
    roundId === undefined ? undefined : eq(roundStandings.roundId, roundId),
  );

/** A player's name for sorting: their account name, or the name an import gave them. */
const sortName = sql`coalesce(${users.name}, ${memberships.placeholderName})`;

/**
 * The rounds a pool's table has rows for, in order, with how many players each has and when the
 * reveal job last wrote it. A round has rows once its picks are all revealed.
 */
export const listScoredRounds = (db: Database, poolId: string) =>
  db
    .select({
      roundId: roundStandings.roundId,
      roundNumber: rounds.number,
      players: count(),
      updatedAt: max(roundStandings.updatedAt).mapWith((value: string | Date) => new Date(value)),
    })
    .from(roundStandings)
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .where(active(poolId))
    .groupBy(roundStandings.roundId, rounds.number)
    .orderBy(asc(rounds.number));

export type ScoredRound = Awaited<ReturnType<typeof listScoredRounds>>[number];

/**
 * One round's season table with each row's place in it: `position` counts from 1 in table order
 * (rank, then name), `tiedWith` is how many players share the rank, `leaderPoints` the leader's
 * total and `players` the size of the table. Window functions see every row of the round, so
 * these stay right on a page of the table.
 */
const seasonTableRows = (db: Database, poolId: string, roundId: string) =>
  db
    .select({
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
      position:
        sql<number>`row_number() over (order by ${roundStandings.rank}, ${sortName}, ${roundStandings.membershipId})`
          .mapWith(Number)
          .as('position'),
      tiedWith: sql<number>`count(*) over (partition by ${roundStandings.rank})`
        .mapWith(Number)
        .as('tied_with'),
      leaderPoints: sql<number>`max(${roundStandings.totalPoints}) over ()`
        .mapWith(Number)
        .as('leader_points'),
      players: sql<number>`count(*) over ()`.mapWith(Number).as('players'),
      // Exact scores and right results (exact included) up to this round, for a score league's
      // Exact and Result columns (#469).
      seasonExact: sql<number>`(select coalesce(sum(s.exact), 0) from round_standings s
        join rounds r on r.id = s.round_id
        where s.membership_id = ${roundStandings.membershipId} and s.pool_id = ${poolId}
          and r.number <= (select number from rounds where id = ${roundId}))`
        .mapWith(Number)
        .as('season_exact'),
      seasonCorrect: sql<number>`(select coalesce(sum(s.correct), 0) from round_standings s
        join rounds r on r.id = s.round_id
        where s.membership_id = ${roundStandings.membershipId} and s.pool_id = ${poolId}
          and r.number <= (select number from rounds where id = ${roundId}))`
        .mapWith(Number)
        .as('season_correct'),
    })
    .from(roundStandings)
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(active(poolId, roundId))
    .as('season_table');

/** A page of a round's season table, in table order (#449). */
export const listSeasonTablePage = (
  db: Database,
  poolId: string,
  roundId: string,
  { limit, offset }: { limit: number; offset: number },
) => {
  const table = seasonTableRows(db, poolId, roundId);
  return db.select().from(table).orderBy(asc(table.position)).limit(limit).offset(offset);
};

export type SeasonTableRow = Awaited<ReturnType<typeof listSeasonTablePage>>[number];

/** One player's row in a round's season table, with their position; undefined without one. */
export const findSeasonTableRow = async (
  db: Database,
  poolId: string,
  roundId: string,
  membershipId: string,
): Promise<SeasonTableRow | undefined> => {
  const table = seasonTableRows(db, poolId, roundId);
  const [row] = await db.select().from(table).where(eq(table.membershipId, membershipId));
  return row;
};

/**
 * Some players' rows in some rounds, for the movement and form of the rows a page shows: points
 * in the round and the rank after it.
 */
export const listStandingsOf = async (
  db: Database,
  poolId: string,
  roundIds: readonly string[],
  membershipIds: readonly string[],
): Promise<{ roundId: string; membershipId: string; roundPoints: number; rank: number }[]> => {
  if (roundIds.length === 0 || membershipIds.length === 0) return [];
  return db
    .select({
      roundId: roundStandings.roundId,
      membershipId: roundStandings.membershipId,
      roundPoints: roundStandings.roundPoints,
      rank: roundStandings.rank,
    })
    .from(roundStandings)
    .where(
      and(
        eq(roundStandings.poolId, poolId),
        inArray(roundStandings.roundId, [...roundIds]),
        inArray(roundStandings.membershipId, [...membershipIds]),
      ),
    );
};

/** One player's rows in every scored round of a pool, in round order. */
export const listMemberStandings = (db: Database, poolId: string, membershipId: string) =>
  db
    .select({
      roundId: roundStandings.roundId,
      roundNumber: rounds.number,
      roundPoints: roundStandings.roundPoints,
      correct: roundStandings.correct,
    })
    .from(roundStandings)
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .where(and(eq(roundStandings.poolId, poolId), eq(roundStandings.membershipId, membershipId)))
    .orderBy(asc(rounds.number));

/** The most correct picks any active player got in one round of a pool, and who; the earliest round wins a tie. */
export const findMostCorrect = async (db: Database, poolId: string) => {
  const [row] = await db
    .select({
      name: users.name,
      placeholderName: memberships.placeholderName,
      correct: roundStandings.correct,
      roundNumber: rounds.number,
    })
    .from(roundStandings)
    .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(active(poolId))
    .orderBy(
      desc(roundStandings.correct),
      asc(rounds.number),
      asc(roundStandings.rank),
      asc(roundStandings.membershipId),
    )
    .limit(1);
  return row;
};

/**
 * One round's leaderboard (Everyone's picks): players by points in the round, then name.
 * `roundRank` is the place in the round (ties share it), `tiedWith` how many players share it.
 */
const roundBoardRows = (db: Database, poolId: string, roundId: string) =>
  db
    .select({
      membershipId: roundStandings.membershipId,
      name: users.name,
      placeholderName: memberships.placeholderName,
      roundPoints: roundStandings.roundPoints,
      correct: roundStandings.correct,
      exact: roundStandings.exact,
      position:
        sql<number>`row_number() over (order by ${roundStandings.roundPoints} desc, ${sortName}, ${roundStandings.membershipId})`
          .mapWith(Number)
          .as('position'),
      roundRank: sql<number>`rank() over (order by ${roundStandings.roundPoints} desc)`
        .mapWith(Number)
        .as('round_rank'),
      tiedWith: sql<number>`count(*) over (partition by ${roundStandings.roundPoints})`
        .mapWith(Number)
        .as('tied_with'),
      players: sql<number>`count(*) over ()`.mapWith(Number).as('players'),
    })
    .from(roundStandings)
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(active(poolId, roundId))
    .as('round_board');

/** A page of a round's leaderboard, best first (#449). */
export const listRoundBoardPage = (
  db: Database,
  poolId: string,
  roundId: string,
  { limit, offset }: { limit: number; offset: number },
) => {
  const board = roundBoardRows(db, poolId, roundId);
  return db.select().from(board).orderBy(asc(board.position)).limit(limit).offset(offset);
};

export type RoundBoardRow = Awaited<ReturnType<typeof listRoundBoardPage>>[number];

/** One player's row in a round's leaderboard, with their position; undefined without one. */
export const findRoundBoardRow = async (
  db: Database,
  poolId: string,
  roundId: string,
  membershipId: string,
): Promise<RoundBoardRow | undefined> => {
  const board = roundBoardRows(db, poolId, roundId);
  const [row] = await db.select().from(board).where(eq(board.membershipId, membershipId));
  return row;
};

/**
 * The round leaderboard rows of the players given, in no set order: the week's points for the rows
 * a page of the season table shows (#723). Only those rows leave the database.
 */
export const listRoundBoardRowsOf = async (
  db: Database,
  poolId: string,
  roundId: string,
  membershipIds: readonly string[],
): Promise<RoundBoardRow[]> => {
  if (membershipIds.length === 0) return [];
  const board = roundBoardRows(db, poolId, roundId);
  return db
    .select()
    .from(board)
    .where(inArray(board.membershipId, [...membershipIds]));
};

/**
 * Who leads each scored round of a pool, and how the viewer did, for the round list and stat
 * cards: up to two leaders per round (the viewer first, then by name) with `leaders`, how many
 * share the top, and `topCorrect`, the most correct picks among them; and the viewer's own row
 * with their place in the round. Only these rows leave the database.
 */
export const listRoundLeaders = async (db: Database, poolId: string, membershipId: string) => {
  const ranked = db
    .select({
      roundId: roundStandings.roundId,
      membershipId: roundStandings.membershipId,
      name: users.name,
      placeholderName: memberships.placeholderName,
      roundPoints: roundStandings.roundPoints,
      correct: roundStandings.correct,
      roundRank:
        sql<number>`rank() over (partition by ${roundStandings.roundId} order by ${roundStandings.roundPoints} desc)`
          .mapWith(Number)
          .as('round_rank'),
      tiedWith:
        sql<number>`count(*) over (partition by ${roundStandings.roundId}, ${roundStandings.roundPoints})`
          .mapWith(Number)
          .as('tied_with'),
      topCorrect:
        sql<number>`max(${roundStandings.correct}) over (partition by ${roundStandings.roundId}, ${roundStandings.roundPoints})`
          .mapWith(Number)
          .as('top_correct'),
      order:
        sql<number>`row_number() over (partition by ${roundStandings.roundId}, ${roundStandings.roundPoints} order by (${roundStandings.membershipId} = ${membershipId}) desc, ${sortName}, ${roundStandings.membershipId})`
          .mapWith(Number)
          .as('leader_order'),
    })
    .from(roundStandings)
    .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
    .leftJoin(users, eq(users.id, memberships.userId))
    .where(active(poolId))
    .as('ranked');
  return db
    .select()
    .from(ranked)
    .where(
      or(and(eq(ranked.roundRank, 1), lte(ranked.order, 2)), eq(ranked.membershipId, membershipId)),
    )
    .orderBy(asc(ranked.roundId), asc(ranked.roundRank), asc(ranked.order));
};

export type RoundLeaderRow = Awaited<ReturnType<typeof listRoundLeaders>>[number];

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

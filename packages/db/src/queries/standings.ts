import { and, asc, eq, gte, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches, results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';

import type { Database } from '../database.ts';
import type { PlayerPick, StandingRow, StandingsInput, StandingsRound } from '@kickoff/core';

/** A pool whose table needs working out again from `fromRound` (a round number) on. */
export interface PoolToRescore {
  readonly poolId: string;
  readonly fromRound: number;
  /** Pass it to `clearRescore`, so a change made meanwhile isn't cleared with it. */
  readonly version: number;
}

/**
 * Pools that something changed for since they were last scored: a pick opened, a round locked, a
 * result or match status changed, or a player joined or left. Database triggers keep this list
 * (migration 0026).
 */
export const listPoolsToRescore = async (db: Database): Promise<PoolToRescore[]> => {
  const rows = await db
    .select({ poolId: pools.id, fromRound: pools.rescoreFromRound, version: pools.rescoreVersion })
    .from(pools)
    .where(isNotNull(pools.rescoreFromRound));
  return rows.flatMap(({ fromRound, ...row }) =>
    fromRound === null ? [] : [{ ...row, fromRound }],
  );
};

/** Whether something changed for a pool that its table doesn't hold yet. */
export const isRescoreDue = async (db: Database, poolId: string): Promise<boolean> => {
  const [row] = await db
    .select({ fromRound: pools.rescoreFromRound })
    .from(pools)
    .where(eq(pools.id, poolId));
  return row !== undefined && row.fromRound !== null;
};

/** The pool's change counter now, to clear its mark after scoring it. */
export const readRescoreVersion = async (db: Database, poolId: string): Promise<number | null> => {
  const [row] = await db
    .select({ version: pools.rescoreVersion })
    .from(pools)
    .where(eq(pools.id, poolId));
  return row?.version ?? null;
};

/**
 * Marks a pool as scored, unless something changed since `version` was read: then it stays
 * marked, from the earliest round either change touched, for the next run.
 */
export const clearRescore = async (db: Database, poolId: string, version: number) => {
  await db
    .update(pools)
    .set({ rescoreFromRound: null })
    .where(and(eq(pools.id, poolId), eq(pools.rescoreVersion, version)));
};

/** What `computeStandings` needs for a pool, and the first round number it covers. */
export type PoolScoring = StandingsInput & {
  /** The first round number worked out; earlier rows stay as they are. Absent for the whole table. */
  readonly fromRound?: number;
};

/**
 * Everything needed to work out a pool's table: its rules, its active players, their revealed
 * picks (shared by all their pools, #445) and the results of its locked rounds. Stops before the first round that still has a
 * sealed pick, because every later total depends on it; that round joins once its picks open.
 *
 * Each player's total starts from their starting points (#443). With `fromRound`, it starts
 * there instead and carries each player's total on from the saved row of the round before, which
 * already holds them. If a player has no saved row there, it loads the whole table.
 */
export const loadPoolScoring = async (
  db: Database,
  poolId: string,
  fromRound?: number,
): Promise<PoolScoring | null> => {
  const [pool] = await db
    .select({
      seasonId: pools.seasonId,
      kind: pools.kind,
      pickStyle: poolRules.pickStyle,
      pointsPerCorrectPick: poolRules.pointsPerCorrectPick,
      missedPickPoints: poolRules.missedPickPoints,
      startsFromRoundId: poolRules.startsFromRoundId,
    })
    .from(pools)
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .where(eq(pools.id, poolId));
  if (!pool) return null;

  const firstNumber =
    pool.startsFromRoundId === null
      ? 1
      : ((
          await db
            .select({ number: rounds.number })
            .from(rounds)
            .where(eq(rounds.id, pool.startsFromRoundId))
        )[0]?.number ?? 1);

  const lockedRounds = await db
    .select({ id: rounds.id, number: rounds.number })
    .from(rounds)
    .where(
      and(
        eq(rounds.seasonId, pool.seasonId),
        isNotNull(rounds.lockedAt),
        gte(rounds.number, firstNumber),
      ),
    )
    .orderBy(asc(rounds.number));

  // A league reads one part of each pick: the score, or the Home or Away tap (#467).
  const readsTap = pool.pickStyle === 'home_away';
  const openPart = readsTap ? sql`${picks.side} is not null` : sql`${picks.homeGoals} is not null`;
  // A competition league like EPL leaves out players with no pick it reads this season (#471):
  // everyone is in it, so its table would fill with players on 0.
  const hasPicked = sql`exists (
    select 1 from ${picks}
    join ${matches} on ${matches.id} = ${picks.matchId}
    join ${rounds} on ${rounds.id} = ${matches.roundId}
    where ${picks.userId} = ${memberships.userId}
      and ${openPart}
      and ${rounds.seasonId} = ${pool.seasonId}
      and ${rounds.number} >= ${firstNumber}
  )`;
  const playerRows = await db
    .select({ id: memberships.id, startingPoints: memberships.startingPoints })
    .from(memberships)
    .where(
      and(
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        pool.kind === 'competition' ? hasPicked : undefined,
      ),
    )
    .orderBy(asc(memberships.createdAt), asc(memberships.id));
  const players = playerRows.map((m) => m.id);
  // Points brought from before the first counted round (#443): every total starts from them.
  const startingPoints = new Map(
    playerRows.filter((m) => m.startingPoints > 0).map((m) => [m.id, m.startingPoints]),
  );

  const rules = {
    pickStyle: pool.pickStyle,
    pointsPerCorrectPick: pool.pointsPerCorrectPick,
    missedPickPoints: pool.missedPickPoints,
  };
  const nothing = { rules, rounds: [], players, picks: new Map() };
  if (lockedRounds.length === 0 || players.length === 0) return nothing;

  // The first locked round with a sealed part this league reads: it and every round after it
  // wait. A sealed part the league doesn't read holds nothing back.
  const sealedRows = await db
    .selectDistinct({ roundId: matches.roundId })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .innerJoin(memberships, eq(memberships.userId, picks.userId))
    .where(
      and(
        readsTap
          ? and(isNull(picks.side), isNotNull(picks.sideCiphertext))
          : and(isNull(picks.homeGoals), isNotNull(picks.scoreCiphertext)),
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        inArray(
          matches.roundId,
          lockedRounds.map((r) => r.id),
        ),
      ),
    );
  const sealed = new Set(sealedRows.map((r) => r.roundId));
  const firstSealed = lockedRounds.findIndex((r) => sealed.has(r.id));
  const ready = firstSealed === -1 ? lockedRounds : lockedRounds.slice(0, firstSealed);

  // Start at the asked round, or earlier if a round before it is still waiting.
  const waitingFrom = lockedRounds[firstSealed]?.number;
  const from =
    fromRound === undefined || fromRound <= firstNumber
      ? null
      : Math.min(fromRound, waitingFrom ?? fromRound);
  const toScore = from === null ? ready : ready.filter((r) => r.number >= from);
  const before = from === null ? undefined : ready.filter((r) => r.number < from).at(-1);

  let startTotals: Map<string, number> | undefined =
    startingPoints.size > 0 ? startingPoints : undefined;
  if (before !== undefined) {
    const saved = await db
      .select({ membershipId: roundStandings.membershipId, total: roundStandings.totalPoints })
      .from(roundStandings)
      .where(and(eq(roundStandings.poolId, poolId), eq(roundStandings.roundId, before.id)));
    startTotals = new Map(saved.map((row) => [row.membershipId, row.total]));
    if (players.some((player) => !startTotals?.has(player))) {
      return loadPoolScoring(db, poolId);
    }
  }
  const partial = {
    ...(from !== null && { fromRound: from }),
    ...(startTotals && { startTotals }),
  };
  if (toScore.length === 0) return { ...nothing, ...partial };

  const roundIds = toScore.map((r) => r.id);
  const matchRows = await db
    .select({
      id: matches.id,
      roundId: matches.roundId,
      status: matches.status,
      homeScore: results.homeScore,
      awayScore: results.awayScore,
    })
    .from(matches)
    .leftJoin(results, eq(results.matchId, matches.id))
    .where(inArray(matches.roundId, roundIds))
    .orderBy(asc(matches.kickoffAt), asc(matches.id));

  const pickRows = await db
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
        eq(memberships.poolId, poolId),
        eq(memberships.status, 'active'),
        sql`${openPart}`,
        inArray(matches.roundId, roundIds),
      ),
    );

  const scoredRounds: StandingsRound[] = toScore.map(({ id }) => ({
    id,
    matches: matchRows
      .filter((m) => m.roundId === id)
      .map((m) => ({
        id: m.id,
        status: m.status,
        ...(m.homeScore !== null &&
          m.awayScore !== null && { score: { home: m.homeScore, away: m.awayScore } }),
      })),
  }));

  const byPlayer = new Map<string, Map<string, PlayerPick>>();
  for (const pick of pickRows) {
    const mine = byPlayer.get(pick.membershipId) ?? new Map<string, PlayerPick>();
    mine.set(pick.matchId, {
      // The check on picks keeps a draw out of the tap.
      tap: pick.side === 'home' || pick.side === 'away' ? pick.side : null,
      score:
        pick.homeGoals === null || pick.awayGoals === null
          ? null
          : { home: pick.homeGoals, away: pick.awayGoals },
    });
    byPlayer.set(pick.membershipId, mine);
  }

  return {
    rules,
    rounds: scoredRounds,
    players,
    picks: byPlayer,
    ...partial,
  };
};

// Ten parameters a row, well under Postgres's 65,535 a statement.
const SAVE_CHUNK = 5_000;

/**
 * Writes a pool's table in a few statements. Only rows whose numbers changed are rewritten, and
 * rows of players or rounds that are no longer in it are removed. With `fromRound`, rows of
 * earlier rounds are left as they are. Returns how many rows changed.
 */
export const saveStandings = async (
  db: Database,
  poolId: string,
  rows: readonly StandingRow[],
  fromRound?: number,
): Promise<number> =>
  db.transaction(async (tx) => {
    const roundIds = [...new Set(rows.map((row) => row.roundId))];
    const membershipIds = [...new Set(rows.map((row) => row.membershipId))];
    const removed = await tx
      .delete(roundStandings)
      .where(
        and(
          eq(roundStandings.poolId, poolId),
          fromRound === undefined
            ? undefined
            : inArray(
                roundStandings.roundId,
                tx
                  .select({ id: rounds.id })
                  .from(rounds)
                  .innerJoin(pools, eq(pools.seasonId, rounds.seasonId))
                  .where(and(eq(pools.id, poolId), gte(rounds.number, fromRound))),
              ),
          or(
            sql`not (${roundStandings.roundId} = any(${sql.param(roundIds)}::uuid[]))`,
            sql`not (${roundStandings.membershipId} = any(${sql.param(membershipIds)}::uuid[]))`,
          ),
        ),
      )
      .returning({ roundId: roundStandings.roundId });

    let changed = removed.length;
    const now = new Date();
    for (let start = 0; start < rows.length; start += SAVE_CHUNK) {
      const saved = await tx
        .insert(roundStandings)
        .values(
          rows.slice(start, start + SAVE_CHUNK).map((row) => ({
            poolId,
            roundId: row.roundId,
            membershipId: row.membershipId,
            roundPoints: row.roundPoints,
            exact: row.exact,
            correct: row.correct,
            wrong: row.wrong,
            missed: row.missed,
            totalPoints: row.totalPoints,
            rank: row.rank,
          })),
        )
        .onConflictDoUpdate({
          target: [roundStandings.roundId, roundStandings.membershipId],
          set: {
            roundPoints: sql`excluded.round_points`,
            exact: sql`excluded.exact`,
            correct: sql`excluded.correct`,
            wrong: sql`excluded.wrong`,
            missed: sql`excluded.missed`,
            totalPoints: sql`excluded.total_points`,
            rank: sql`excluded.rank`,
            updatedAt: now,
          },
          // Leave rows that didn't change alone, so updated_at says when the numbers last moved.
          setWhere: sql`(${roundStandings.roundPoints}, ${roundStandings.exact}, ${roundStandings.correct}, ${roundStandings.wrong}, ${roundStandings.missed}, ${roundStandings.totalPoints}, ${roundStandings.rank}) is distinct from (excluded.round_points, excluded.exact, excluded.correct, excluded.wrong, excluded.missed, excluded.total_points, excluded.rank)`,
        })
        .returning({ roundId: roundStandings.roundId });
      changed += saved.length;
    }
    return changed;
  });

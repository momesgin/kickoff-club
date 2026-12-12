import { and, asc, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches, results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { applyCorrection, listPoolCorrections } from './corrections.ts';

import type { Database } from '../database.ts';
import type { StandingRow, StandingsInput, StandingsRound, Side } from '@kickoff/core';

/** Pools with at least one locked round: the ones with a table to keep up to date. */
export const listPoolsToScore = async (db: Database): Promise<string[]> => {
  const rows = await db
    .selectDistinct({ poolId: pools.id })
    .from(pools)
    .innerJoin(rounds, eq(rounds.seasonId, pools.seasonId))
    .where(isNotNull(rounds.lockedAt));
  return rows.map((row) => row.poolId);
};

/**
 * Everything needed to work out a pool's table: its rules, its active players, their revealed
 * picks and the results of its locked rounds. Stops before the first round that still has a
 * sealed pick, because every later total depends on it; that round joins once its picks open.
 */
export const loadPoolScoring = async (
  db: Database,
  poolId: string,
): Promise<StandingsInput | null> => {
  const [pool] = await db
    .select({
      seasonId: pools.seasonId,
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
    .select({ id: rounds.id })
    .from(rounds)
    .where(
      and(
        eq(rounds.seasonId, pool.seasonId),
        isNotNull(rounds.lockedAt),
        gte(rounds.number, firstNumber),
      ),
    )
    .orderBy(asc(rounds.number));

  const players = (
    await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active')))
      .orderBy(asc(memberships.createdAt), asc(memberships.id))
  ).map((m) => m.id);

  const rules = {
    pickStyle: pool.pickStyle,
    pointsPerCorrectPick: pool.pointsPerCorrectPick,
    missedPickPoints: pool.missedPickPoints,
  };
  if (lockedRounds.length === 0 || players.length === 0) {
    return { rules, rounds: [], players, picks: new Map() };
  }

  const roundIds = lockedRounds.map((r) => r.id);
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
    .select({ membershipId: picks.membershipId, matchId: picks.matchId, side: picks.side })
    .from(picks)
    .innerJoin(matches, eq(matches.id, picks.matchId))
    .where(and(inArray(picks.membershipId, players), inArray(matches.roundId, roundIds)));

  // The pool's own corrections (#44) take the place of the feed.
  const corrections = new Map(
    (
      await listPoolCorrections(
        db,
        poolId,
        matchRows.map((m) => m.id),
      )
    ).map((c) => [c.matchId, c]),
  );

  const roundOf = new Map(matchRows.map((m) => [m.id, m.roundId]));
  const stillSealed = new Set(
    pickRows.filter((p) => p.side === null).map((p) => roundOf.get(p.matchId)),
  );

  const scoredRounds: StandingsRound[] = [];
  for (const { id } of lockedRounds) {
    if (stillSealed.has(id)) break;
    scoredRounds.push({
      id,
      matches: matchRows
        .filter((m) => m.roundId === id)
        .map((m) =>
          applyCorrection(
            {
              id: m.id,
              status: m.status,
              ...(m.homeScore !== null &&
                m.awayScore !== null && { score: { home: m.homeScore, away: m.awayScore } }),
            },
            corrections.get(m.id),
          ),
        ),
    });
  }

  const byPlayer = new Map<string, Map<string, Side>>();
  for (const pick of pickRows) {
    if (pick.side === null) continue;
    const mine = byPlayer.get(pick.membershipId) ?? new Map<string, Side>();
    mine.set(pick.matchId, pick.side);
    byPlayer.set(pick.membershipId, mine);
  }

  return { rules, rounds: scoredRounds, players, picks: byPlayer };
};

/**
 * Writes a pool's table. Only rows whose numbers changed are rewritten, and rows of players or
 * rounds that are no longer in it are removed. Returns how many rows changed.
 */
export const saveStandings = async (
  db: Database,
  poolId: string,
  rows: readonly StandingRow[],
): Promise<number> =>
  db.transaction(async (tx) => {
    let changed = 0;
    const keep = new Set(rows.map((row) => `${row.roundId}:${row.membershipId}`));
    const existing = await tx
      .select({ roundId: roundStandings.roundId, membershipId: roundStandings.membershipId })
      .from(roundStandings)
      .where(eq(roundStandings.poolId, poolId));
    for (const old of existing) {
      if (keep.has(`${old.roundId}:${old.membershipId}`)) continue;
      await tx
        .delete(roundStandings)
        .where(
          and(
            eq(roundStandings.roundId, old.roundId),
            eq(roundStandings.membershipId, old.membershipId),
          ),
        );
      changed += 1;
    }

    for (const row of rows) {
      const values = {
        roundPoints: row.roundPoints,
        correct: row.correct,
        wrong: row.wrong,
        missed: row.missed,
        totalPoints: row.totalPoints,
        rank: row.rank,
      };
      const saved = await tx
        .insert(roundStandings)
        .values({ poolId, roundId: row.roundId, membershipId: row.membershipId, ...values })
        .onConflictDoUpdate({
          target: [roundStandings.roundId, roundStandings.membershipId],
          set: { ...values, updatedAt: new Date() },
          // Leave rows that didn't change alone, so updated_at says when the numbers last moved.
          setWhere: sql`(${roundStandings.roundPoints}, ${roundStandings.correct}, ${roundStandings.wrong}, ${roundStandings.missed}, ${roundStandings.totalPoints}, ${roundStandings.rank}) is distinct from (excluded.round_points, excluded.correct, excluded.wrong, excluded.missed, excluded.total_points, excluded.rank)`,
        })
        .returning({ roundId: roundStandings.roundId });
      changed += saved.length;
    }
    return changed;
  });

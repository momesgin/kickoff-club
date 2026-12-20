import { outcomeOf } from '@kickoff/core';
import { and, asc, eq, gte, inArray, isNotNull, or } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { teams } from '../schema/teams.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';
import type { Side } from '@kickoff/core';

/** A small seeded random generator (mulberry32), so the same seed gives the same picks. */
const randomFrom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** About one pick in twelve is left out, as when someone forgets a match. */
const MISSED_SHARE = 1 / 12;

export interface TestPoolRound {
  readonly number: number;
  readonly matches: readonly {
    readonly id: string;
    readonly home: { readonly name: string; readonly code: string };
    readonly away: { readonly name: string; readonly code: string };
  }[];
}

export interface TestPoolPicks {
  /** The pool's locked rounds from its first, oldest first, with their matches by kickoff. */
  readonly rounds: readonly TestPoolRound[];
  /** Active players in the order they joined, with their open picks by match id. */
  readonly players: readonly { readonly name: string; readonly picks: ReadonlyMap<string, Side> }[];
}

/** A pool's locked rounds, players and open picks: what the test pool fills and exports. */
export const loadTestPoolPicks = async (db: Database, poolId: string): Promise<TestPoolPicks> => {
  const [pool] = await db
    .select({ seasonId: pools.seasonId, startsFromRoundId: poolRules.startsFromRoundId })
    .from(pools)
    .innerJoin(poolRules, eq(poolRules.poolId, pools.id))
    .where(eq(pools.id, poolId));
  if (!pool) throw new Error('No such league.');

  const [first] =
    pool.startsFromRoundId === null
      ? [{ number: 1 }]
      : await db
          .select({ number: rounds.number })
          .from(rounds)
          .where(eq(rounds.id, pool.startsFromRoundId));
  const locked = await db
    .select({ id: rounds.id, number: rounds.number })
    .from(rounds)
    .where(
      and(
        eq(rounds.seasonId, pool.seasonId),
        isNotNull(rounds.lockedAt),
        gte(rounds.number, first?.number ?? 1),
      ),
    )
    .orderBy(asc(rounds.number));

  const matchRows =
    locked.length === 0
      ? []
      : await db
          .select({
            id: matches.id,
            roundId: matches.roundId,
            homeTeamId: matches.homeTeamId,
            awayTeamId: matches.awayTeamId,
          })
          .from(matches)
          .where(
            inArray(
              matches.roundId,
              locked.map((round) => round.id),
            ),
          )
          .orderBy(asc(matches.kickoffAt), asc(matches.id));
  const teamIds = [...new Set(matchRows.flatMap((m) => [m.homeTeamId, m.awayTeamId]))];
  const teamRows =
    teamIds.length === 0
      ? []
      : await db
          .select({ id: teams.id, name: teams.shortName, code: teams.code })
          .from(teams)
          .where(inArray(teams.id, teamIds));
  const team = new Map(teamRows.map((row) => [row.id, { name: row.name, code: row.code }]));
  const teamOf = (id: string) => team.get(id) ?? { name: '?', code: '?' };

  const players = await db
    .select({ id: memberships.id, userId: users.id, name: users.name })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active')))
    .orderBy(asc(memberships.createdAt), asc(memberships.id));
  const pickRows =
    players.length === 0 || matchRows.length === 0
      ? []
      : await db
          .select({
            userId: picks.userId,
            matchId: picks.matchId,
            side: picks.side,
            homeGoals: picks.homeGoals,
            awayGoals: picks.awayGoals,
          })
          .from(picks)
          .where(
            and(
              inArray(
                picks.userId,
                players.map((player) => player.userId),
              ),
              inArray(
                picks.matchId,
                matchRows.map((match) => match.id),
              ),
              or(isNotNull(picks.side), isNotNull(picks.homeGoals)),
            ),
          );

  return {
    rounds: locked.map((round) => ({
      number: round.number,
      matches: matchRows
        .filter((match) => match.roundId === round.id)
        .map((match) => ({
          id: match.id,
          home: teamOf(match.homeTeamId),
          away: teamOf(match.awayTeamId),
        })),
    })),
    players: players.map((player) => ({
      name: player.name,
      // A typed score counts as its result here, so the CSV files show Home, Draw or Away.
      picks: new Map(
        pickRows.flatMap((row): [string, Side][] => {
          if (row.userId !== player.userId) return [];
          if (row.homeGoals !== null && row.awayGoals !== null) {
            return [[row.matchId, outcomeOf({ home: row.homeGoals, away: row.awayGoals })]];
          }
          return row.side === null ? [] : [[row.matchId, row.side]];
        }),
      ),
    })),
  };
};

/**
 * Gives every active player of a test pool a random, already open pick for each match of its
 * locked rounds, with a few left out (#349). The same seed gives the same picks and keeps the
 * same ones out, so running it again only fills weeks locked since. For local test data only.
 */
export const fillTestPicks = async (
  db: Database,
  input: { readonly poolId: string; readonly seed: number },
): Promise<number> => {
  const [rules] = await db
    .select({ pickStyle: poolRules.pickStyle })
    .from(poolRules)
    .where(eq(poolRules.poolId, input.poolId));
  if (!rules) throw new Error('No such league.');
  const { rounds: played } = await loadTestPoolPicks(db, input.poolId);
  const lockedAt = new Map(
    (
      await db
        .select({ number: rounds.number, lockedAt: rounds.lockedAt })
        .from(rounds)
        .innerJoin(pools, eq(pools.seasonId, rounds.seasonId))
        .where(and(eq(pools.id, input.poolId), isNotNull(rounds.lockedAt)))
    ).map((row) => [row.number, row.lockedAt] as const),
  );
  // Picks belong to people (#445), so players who aren't on the app yet get none.
  const players = (
    await db
      .select({ userId: memberships.userId })
      .from(memberships)
      .where(and(eq(memberships.poolId, input.poolId), eq(memberships.status, 'active')))
      .orderBy(asc(memberships.createdAt), asc(memberships.id))
  ).flatMap(({ userId }) => (userId === null ? [] : [userId]));

  const random = randomFrom(input.seed);
  // A score league gets a score (0 to 3 goals a side), a home/away league a tap.
  const pickFor = (): Partial<typeof picks.$inferInsert> => {
    const roll = random();
    const goals = () => Math.floor(random() * 4);
    return rules.pickStyle === 'home_away'
      ? { side: roll < 0.5 ? 'home' : 'away' }
      : { homeGoals: goals(), awayGoals: goals() };
  };

  const rows: (typeof picks.$inferInsert)[] = [];
  for (const round of played) {
    for (const match of round.matches) {
      for (const player of players) {
        // Both numbers are drawn every time, so one player's missed pick doesn't shift the rest.
        const missed = random() < MISSED_SHARE;
        const picked = pickFor();
        if (missed) continue;
        const revealedAt = lockedAt.get(round.number) ?? new Date();
        rows.push({
          userId: player,
          matchId: match.id,
          ...picked,
          ...(picked.side === undefined
            ? { scoreRevealedAt: revealedAt }
            : { sideRevealedAt: revealedAt }),
        });
      }
    }
  }
  let saved = 0;
  // In batches, to stay well under Postgres's limit on values in one statement.
  for (let start = 0; start < rows.length; start += 1000) {
    const added = await db
      .insert(picks)
      .values(rows.slice(start, start + 1000))
      .onConflictDoNothing({ target: [picks.userId, picks.matchId] })
      .returning({ id: picks.id });
    saved += added.length;
  }
  return saved;
};

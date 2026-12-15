import { and, asc, desc, eq } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { memberships, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';

import type { Database } from '../database.ts';

/** How one player's season in the pool ended, from the last revealed round's table. */
export interface PlayerRecap {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  /** Null when no round of the pool had been revealed with this player in it. */
  readonly standing: {
    readonly rank: number;
    /** Another player had the same place. */
    readonly shared: boolean;
    readonly points: number;
    readonly correct: number;
    /** Every pick that counted: correct, wrong and missed. */
    readonly picks: number;
    readonly rounds: number;
  } | null;
}

export type DeletePoolResult =
  | { readonly deleted: false }
  | {
      readonly deleted: true;
      readonly poolName: string;
      readonly competitionName: string;
      readonly seasonName: string;
      readonly roundLabel: string;
      /** Players on the last revealed table. */
      readonly tableSize: number;
      /** First place on that table, more than one name when shared. Null before any reveal. */
      readonly leaders: { readonly names: readonly string[]; readonly points: number } | null;
      /** Every active player with an account, the admin included. */
      readonly players: readonly PlayerRecap[];
    };

/**
 * Deletes a pool and, through the foreign keys, everything in it. Only its active admin can.
 * Reads the recap each player's email needs first, in the same transaction, because the delete
 * takes the table with it. Only revealed rounds have standings, so no sealed pick is read.
 */
export const deletePool = (
  db: Database,
  { poolId, userId }: { poolId: string; userId: string },
): Promise<DeletePoolResult> =>
  db.transaction(async (tx) => {
    const [pool] = await tx
      .select({
        name: pools.name,
        competitionName: competitions.name,
        seasonName: seasons.name,
        roundLabel: competitions.roundLabel,
      })
      .from(pools)
      .innerJoin(seasons, eq(seasons.id, pools.seasonId))
      .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
      .innerJoin(memberships, eq(memberships.poolId, pools.id))
      .where(
        and(
          eq(pools.id, poolId),
          eq(memberships.userId, userId),
          eq(memberships.status, 'active'),
          eq(memberships.role, 'admin'),
        ),
      )
      .for('update', { of: pools });
    if (!pool) return { deleted: false };

    const people = await tx
      .select({
        membershipId: memberships.id,
        userId: users.id,
        name: users.name,
        email: users.email,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.poolId, poolId), eq(memberships.status, 'active')))
      .orderBy(asc(users.name));

    // Newest round first, so the first row for each player is where they ended.
    const rows = await tx
      .select({
        membershipId: roundStandings.membershipId,
        roundId: roundStandings.roundId,
        rank: roundStandings.rank,
        totalPoints: roundStandings.totalPoints,
        correct: roundStandings.correct,
        wrong: roundStandings.wrong,
        missed: roundStandings.missed,
        name: users.name,
        placeholderName: memberships.placeholderName,
      })
      .from(roundStandings)
      .innerJoin(rounds, eq(rounds.id, roundStandings.roundId))
      .innerJoin(memberships, eq(memberships.id, roundStandings.membershipId))
      .leftJoin(users, eq(users.id, memberships.userId))
      .where(eq(roundStandings.poolId, poolId))
      .orderBy(desc(rounds.number));

    const lastRoundId = rows[0]?.roundId;
    const lastTable = rows.filter((row) => row.roundId === lastRoundId);
    const firsts = lastTable.filter((row) => row.rank === 1);
    const rankCounts = new Map<number, number>();
    for (const row of lastTable) rankCounts.set(row.rank, (rankCounts.get(row.rank) ?? 0) + 1);

    const players = people.map(({ membershipId, ...person }): PlayerRecap => {
      const mine = rows.filter((row) => row.membershipId === membershipId);
      const last = mine[0];
      if (!last) return { ...person, standing: null };
      return {
        ...person,
        standing: {
          rank: last.rank,
          shared: (rankCounts.get(last.rank) ?? 0) > 1 && last.roundId === lastRoundId,
          points: last.totalPoints,
          correct: mine.reduce((sum, row) => sum + row.correct, 0),
          picks: mine.reduce((sum, row) => sum + row.correct + row.wrong + row.missed, 0),
          rounds: mine.length,
        },
      };
    });

    await tx.delete(pools).where(eq(pools.id, poolId));

    return {
      deleted: true,
      poolName: pool.name,
      competitionName: pool.competitionName,
      seasonName: pool.seasonName,
      roundLabel: pool.roundLabel,
      tableSize: lastTable.length,
      leaders:
        firsts.length === 0
          ? null
          : {
              names: firsts
                .map((row) => row.name ?? row.placeholderName ?? 'A player')
                .sort((a, b) => a.localeCompare(b, 'en-GB')),
              points: firsts[0]?.totalPoints ?? 0,
            },
      players,
    };
  });

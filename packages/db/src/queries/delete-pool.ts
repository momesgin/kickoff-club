import { poolRecap } from '@kickoff/core';
import { and, asc, eq } from 'drizzle-orm';

import { competitions, seasons } from '../schema/competitions.ts';
import { memberships, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { listRecapRows } from './season-end.ts';

import type { Database } from '../database.ts';
import type { RecapStanding } from '@kickoff/core';

/** How one player's season in the pool ended, from the last revealed round's table. */
export interface PlayerRecap {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  /** Null when no round of the pool had been revealed with this player in it. */
  readonly standing: RecapStanding | null;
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

    const recap = poolRecap(await listRecapRows(tx, poolId));
    const players = people.map(({ membershipId, ...person }): PlayerRecap => ({
      ...person,
      standing: recap.standings.get(membershipId) ?? null,
    }));

    await tx.delete(pools).where(eq(pools.id, poolId));

    return {
      deleted: true,
      poolName: pool.name,
      competitionName: pool.competitionName,
      seasonName: pool.seasonName,
      roundLabel: pool.roundLabel,
      tableSize: recap.tableSize,
      leaders: recap.leaders,
      players,
    };
  });

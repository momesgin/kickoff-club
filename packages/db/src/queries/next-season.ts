import { and, asc, count, eq, gt, gte, isNotNull, sql } from 'drizzle-orm';

import { rounds, seasons } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { poolTeamLogos } from '../schema/team-logos.ts';
import { users } from '../schema/users.ts';
import { newInviteCode } from './invite-code.ts';
import { isSeasonFinished } from './season-end.ts';

import type { Database } from '../database.ts';

/** A season a finished pool can carry on into. */
export interface NextSeason {
  readonly seasonId: string;
  readonly seasonName: string;
}

/**
 * The next season of the pool's competition that a pool can be made for, like on Create a pool:
 * it starts after the pool's season, hasn't ended and has its fixtures loaded.
 */
export const findNextSeason = async (
  db: Database,
  poolId: string,
  today: string,
): Promise<NextSeason | undefined> => {
  const [current] = await db
    .select({ competitionId: seasons.competitionId, startsOn: seasons.startsOn })
    .from(pools)
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    // A competition league isn't carried on by an admin (#450).
    .where(and(eq(pools.id, poolId), eq(pools.kind, 'private')));
  if (!current) return undefined;
  const [next] = await db
    .select({ seasonId: seasons.id, seasonName: seasons.name })
    .from(seasons)
    .where(
      and(
        eq(seasons.competitionId, current.competitionId),
        gt(seasons.startsOn, current.startsOn),
        gte(seasons.endsOn, today),
        sql`exists (select 1 from ${matches} join ${rounds} on ${rounds.id} = ${matches.roundId}
          where ${rounds.seasonId} = ${seasons.id})`,
      ),
    )
    .orderBy(asc(seasons.startsOn))
    .limit(1);
  return next;
};

/** The pool that was started from this one for the next season, if there is one. */
export const findNextSeasonPool = async (db: Database, poolId: string) => {
  const [next] = await db
    .select({ poolId: pools.id, seasonName: seasons.name })
    .from(pools)
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .where(eq(pools.previousPoolId, poolId));
  return next;
};

/** Who `startNextSeason` carries over: each active player with an account, the admin included. */
const carried = (poolId: string) =>
  and(
    eq(memberships.poolId, poolId),
    eq(memberships.status, 'active'),
    isNotNull(memberships.userId),
  );

/** How many players `startNextSeason` would carry over, for the card that offers it. */
export const countCarriedPlayers = async (db: Database, poolId: string) => {
  const [row] = await db.select({ players: count() }).from(memberships).where(carried(poolId));
  return row?.players ?? 0;
};

export type StartNextSeasonResult =
  | {
      readonly status: 'started';
      readonly poolId: string;
      readonly seasonName: string;
      /** Everyone carried over but the admin, to tell by email. */
      readonly players: readonly { readonly email: string }[];
    }
  /** Started before, in another tab or by an earlier press: the pool that exists. */
  | { readonly status: 'already-started'; readonly poolId: string }
  | { readonly status: 'not-admin' }
  | { readonly status: 'not-finished' }
  | { readonly status: 'no-next-season' };

/**
 * Starts the next season of a finished pool (#413), in one transaction: a new pool for the next
 * season with the same name, description, prize note, logos and scoring rules, and every active
 * player with an account in the same role. Picks, points and the table start fresh, with a new
 * invite code. The finished pool stays as it is. Only the admin can do it, and only once: the
 * finished pool's row is locked while it runs, and `previous_pool_id` is unique.
 */
export const startNextSeason = (
  db: Database,
  input: { readonly poolId: string; readonly adminId: string; readonly now: Date },
): Promise<StartNextSeasonResult> =>
  db.transaction(async (tx) => {
    const [pool] = await tx.select().from(pools).where(eq(pools.id, input.poolId)).for('update');
    // A competition league has no admin: Kickoff Club makes next season's one (#450).
    if (pool?.kind !== 'private') return { status: 'not-admin' };

    const started = await findNextSeasonPool(tx, pool.id);
    if (started) return { status: 'already-started', poolId: started.poolId };

    const [admin] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.poolId, pool.id),
          eq(memberships.userId, input.adminId),
          eq(memberships.role, 'admin'),
          eq(memberships.status, 'active'),
        ),
      );
    if (!admin) return { status: 'not-admin' };
    if (!(await isSeasonFinished(tx, pool.seasonId))) return { status: 'not-finished' };

    const season = await findNextSeason(tx, pool.id, input.now.toISOString().slice(0, 10));
    if (!season) return { status: 'no-next-season' };

    const [created] = await tx
      .insert(pools)
      .values({
        seasonId: season.seasonId,
        name: pool.name,
        description: pool.description,
        prizeNote: pool.prizeNote,
        inviteCode: newInviteCode(),
        createdBy: input.adminId,
        previousPoolId: pool.id,
        createdAt: input.now,
      })
      .returning({ id: pools.id });
    if (!created) throw new Error('The league was not created.');

    // The rules can change again until the new season's first kickoff, as for a new pool.
    const [rules] = await tx.select().from(poolRules).where(eq(poolRules.poolId, pool.id));
    await tx.insert(poolRules).values({
      poolId: created.id,
      ...(rules && {
        pickStyle: rules.pickStyle,
        pointsPerCorrectPick: rules.pointsPerCorrectPick,
        missedPickPoints: rules.missedPickPoints,
      }),
    });

    const players = await tx
      .select({ userId: memberships.userId, role: memberships.role, email: users.email })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(carried(pool.id));
    if (players.length > 0) {
      await tx.insert(memberships).values(
        players.map((player) => ({
          poolId: created.id,
          userId: player.userId,
          role: player.role,
          status: 'active' as const,
          joinedAt: input.now,
        })),
      );
    }

    const [logo] = await tx.select().from(poolLogos).where(eq(poolLogos.poolId, pool.id));
    if (logo) {
      await tx.insert(poolLogos).values({
        poolId: created.id,
        image: logo.image,
        contentType: logo.contentType,
        uploadedBy: logo.uploadedBy,
      });
    }
    const teamLogos = await tx
      .select()
      .from(poolTeamLogos)
      .where(eq(poolTeamLogos.poolId, pool.id));
    if (teamLogos.length > 0) {
      await tx.insert(poolTeamLogos).values(
        teamLogos.map((teamLogo) => ({
          poolId: created.id,
          teamId: teamLogo.teamId,
          image: teamLogo.image,
          contentType: teamLogo.contentType,
          uploadedBy: teamLogo.uploadedBy,
        })),
      );
    }

    return {
      status: 'started',
      poolId: created.id,
      seasonName: season.seasonName,
      players: players
        .filter((player) => player.userId !== input.adminId)
        .map(({ email }) => ({ email })),
    };
  });

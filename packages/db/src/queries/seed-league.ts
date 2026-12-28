import { and, desc, eq } from 'drizzle-orm';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { createPool } from './create-pool.ts';

import type { Database } from '../database.ts';

export interface SeedLeaguePlayer {
  /** Shown until the person joins and the admin merges them into this row. 1-30 characters. */
  readonly name: string;
  readonly startingPoints: number;
}

export interface SeedLeagueInput {
  /** e.g. `premier-league`. Its latest season is used. */
  readonly competitionSlug: string;
  readonly name: string;
  /** Must already have an account: they become the admin. */
  readonly adminEmail: string;
  readonly adminStartingPoints: number;
  readonly players: readonly SeedLeaguePlayer[];
  readonly now: Date;
}

export type SeedLeagueResult =
  | {
      readonly status: 'created';
      readonly poolId: string;
      /** Number of the first round that counts. Starting points can change until it locks. */
      readonly firstRound: number | null;
      readonly placeholders: number;
    }
  /** A league with this name is in the season already, so nothing was changed. */
  | { readonly status: 'exists'; readonly poolId: string }
  | { readonly status: 'no-admin' }
  | { readonly status: 'season-closed' }
  | { readonly status: 'name-taken' };

const validPoints = (points: number) => Number.isInteger(points) && points >= 0;

/**
 * Creates a Home/Away league that moves to the app partway through a season (#505), such as the
 * friends' league: 1 point for each right tap, a draw counts as Away, missed picks score 0. It
 * counts from the first round still open for picks, so the admin can still change starting
 * points in the app until that round locks. The admin gets their starting points; every other
 * player is a placeholder with theirs, which the admin merges into the person once they join.
 * One transaction; running it again finds the league by name and changes nothing.
 */
export const seedLeague = async (
  db: Database,
  input: SeedLeagueInput,
): Promise<SeedLeagueResult> => {
  const names = input.players.map((player) => player.name.trim());
  if (names.some((name) => name.length < 1 || name.length > 30)) {
    throw new Error('Each player name must be 1 to 30 characters.');
  }
  if (new Set(names.map((name) => name.toLowerCase())).size !== names.length) {
    throw new Error('The same player name appears twice.');
  }
  const points = [input.adminStartingPoints, ...input.players.map((p) => p.startingPoints)];
  if (!points.every(validPoints)) {
    throw new Error('Starting points must be whole numbers of 0 or more.');
  }

  return db.transaction(async (tx) => {
    const [season] = await tx
      .select({ id: seasons.id })
      .from(seasons)
      .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
      .where(eq(competitions.slug, input.competitionSlug))
      .orderBy(desc(seasons.startsOn))
      .limit(1);
    if (!season) return { status: 'season-closed' } as const;

    const [existing] = await tx
      .select({ id: pools.id })
      .from(pools)
      .where(and(eq(pools.seasonId, season.id), eq(pools.name, input.name.trim())));
    if (existing) return { status: 'exists', poolId: existing.id } as const;

    const [admin] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.adminEmail.trim().toLowerCase()));
    if (!admin) return { status: 'no-admin' } as const;

    const created = await createPool(tx, {
      seasonId: season.id,
      name: input.name.trim(),
      startFrom: 'next',
      adminId: admin.id,
      now: input.now,
    });
    if (created.status === 'round-locked') return { status: 'season-closed' } as const;
    if (created.status !== 'created') return created;
    const poolId = created.poolId;

    await tx
      .update(poolRules)
      .set({ pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 })
      .where(eq(poolRules.poolId, poolId));
    await tx
      .update(memberships)
      .set({ startingPoints: input.adminStartingPoints })
      .where(and(eq(memberships.poolId, poolId), eq(memberships.userId, admin.id)));
    if (input.players.length > 0) {
      await tx.insert(memberships).values(
        input.players.map((player) => ({
          poolId,
          placeholderName: player.name.trim(),
          startingPoints: player.startingPoints,
          role: 'player' as const,
          status: 'active' as const,
          joinedAt: input.now,
        })),
      );
    }

    const [first] = await tx
      .select({ number: rounds.number })
      .from(poolRules)
      .innerJoin(rounds, eq(rounds.id, poolRules.startsFromRoundId))
      .where(eq(poolRules.poolId, poolId));
    return {
      status: 'created',
      poolId,
      firstRound: first?.number ?? null,
      placeholders: input.players.length,
    } as const;
  });
};

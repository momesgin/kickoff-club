import { and, asc, count, desc, eq, gte, ilike, isNull, sql } from 'drizzle-orm';

import { competitions, seasons } from '../schema/competitions.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, pools } from '../schema/pools.ts';
import { isSeasonFinished } from './season-end.ts';

import type { Database } from '../database.ts';

/** A public league as search shows it (#529): no member names, no picks. */
export interface PublicPool {
  readonly poolId: string;
  readonly poolName: string;
  readonly competitionName: string;
  /** The competition's slug, for the league's default logo. */
  readonly competitionSlug: string;
  readonly playerCount: number;
  /** The version of the league's uploaded logo, or null when it shows the default. */
  readonly logoVersion: string | null;
}

/** Most results one search returns. */
export const PUBLIC_SEARCH_LIMIT = 20;

/** `%` and `_` in what someone typed match themselves, not any text. */
const likeText = (text: string) => text.replaceAll(/[\\%_]/gu, (char) => `\\${char}`);

const isPublic = and(eq(pools.kind, 'private'), eq(pools.visibility, 'public'));

/**
 * Public leagues this person is not playing in, whose name has the search text in it (any case),
 * with the most players first. An empty search lists them all, up to the limit. Leagues whose
 * season is over are left out, since nobody new can join them. Private leagues never show.
 */
export const searchPublicPools = async (
  db: Database,
  { userId, query, today }: { userId: string; query: string; today: string },
): Promise<PublicPool[]> => {
  const text = query.trim();
  const playerCount = db
    .select({ poolId: memberships.poolId, total: count().as('total') })
    .from(memberships)
    .where(eq(memberships.status, 'active'))
    .groupBy(memberships.poolId)
    .as('player_count');
  const mine = db
    .select({ poolId: memberships.poolId })
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')))
    .as('mine');

  const rows = await db
    .select({
      poolId: pools.id,
      poolName: pools.name,
      seasonId: pools.seasonId,
      competitionName: competitions.name,
      competitionSlug: competitions.slug,
      playerCount: sql<number>`coalesce(${playerCount.total}, 0)`.mapWith(Number),
      logoUpdatedAt: poolLogos.updatedAt,
    })
    .from(pools)
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .leftJoin(playerCount, eq(playerCount.poolId, pools.id))
    .leftJoin(mine, eq(mine.poolId, pools.id))
    .leftJoin(poolLogos, eq(poolLogos.poolId, pools.id))
    .where(
      and(
        isPublic,
        isNull(mine.poolId),
        gte(seasons.endsOn, today),
        text === '' ? undefined : ilike(pools.name, `%${likeText(text)}%`),
      ),
    )
    .orderBy(
      desc(sql`coalesce(${playerCount.total}, 0)`),
      asc(sql`lower(${pools.name})`),
      asc(pools.id),
    )
    .limit(PUBLIC_SEARCH_LIMIT);

  const seasonIds = [...new Set(rows.map((row) => row.seasonId))];
  const finished = new Set(
    (
      await Promise.all(seasonIds.map(async (id) => ((await isSeasonFinished(db, id)) ? [id] : [])))
    ).flat(),
  );
  return rows
    .filter((row) => !finished.has(row.seasonId))
    .map(({ seasonId: _seasonId, logoUpdatedAt, ...row }) => ({
      ...row,
      logoVersion: logoUpdatedAt === null ? null : String(logoUpdatedAt.getTime()),
    }));
};

/** Whether anyone may find and join this league. */
export const isPublicPool = async (db: Database, poolId: string): Promise<boolean> => {
  const [pool] = await db
    .select({ id: pools.id })
    .from(pools)
    .where(and(eq(pools.id, poolId), isPublic));
  return pool !== undefined;
};

export type JoinPublicPoolResult =
  | { readonly status: 'joined'; readonly poolId: string }
  | { readonly status: 'member'; readonly poolId: string }
  /** The league's season is over, so nobody new can join. */
  | { readonly status: 'closed'; readonly poolId: string }
  /** No such league, or it is private. */
  | { readonly status: 'not-found' };

/**
 * Joins a public league at once, with no wait for the admin (#529). Someone who left before comes
 * back with their old row and points; a request that was waiting becomes a membership. Safe to
 * repeat.
 */
export const joinPublicPool = (
  db: Database,
  { poolId, userId, now }: { poolId: string; userId: string; now: Date },
): Promise<JoinPublicPoolResult> =>
  db.transaction(async (tx) => {
    const [pool] = await tx
      .select({ id: pools.id, seasonId: pools.seasonId })
      .from(pools)
      .where(and(eq(pools.id, poolId), isPublic));
    if (!pool) return { status: 'not-found' };

    const [existing] = await tx
      .select({ id: memberships.id, status: memberships.status })
      .from(memberships)
      .where(and(eq(memberships.poolId, pool.id), eq(memberships.userId, userId)));
    if (existing?.status === 'active') return { status: 'member', poolId: pool.id };
    if (await isSeasonFinished(tx, pool.seasonId)) return { status: 'closed', poolId: pool.id };

    if (existing) {
      await tx
        .update(memberships)
        .set({ status: 'active', role: 'player', joinedAt: now, leftAt: null, updatedAt: now })
        .where(eq(memberships.id, existing.id));
    } else {
      await tx
        .insert(memberships)
        .values({
          poolId: pool.id,
          userId,
          status: 'active',
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing();
    }
    return { status: 'joined', poolId: pool.id };
  });

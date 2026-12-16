import { and, asc, eq, gte, isNotNull, notExists, or, sql } from 'drizzle-orm';

import { competitions, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { newInviteCode } from './invite-code.ts';
import { isSeasonFinished } from './season-end.ts';

import type { Database } from '../database.ts';

/**
 * How a competition league scores (#450): home, draw or away, with the default points (1 for a
 * correct pick, 0 for a missed one), over the whole season.
 */
export const COMPETITION_LEAGUE_RULES = {
  pickStyle: 'home_draw_away',
  pointsPerCorrectPick: 1,
  missedPickPoints: 0,
} as const;

/** A competition league that `makeCompetitionLeagues` made. */
export interface MadeCompetitionLeague {
  readonly poolId: string;
  readonly name: string;
  readonly seasonName: string;
}

/**
 * Makes the league that Kickoff Club runs (like EPL) for every season that hasn't ended, of every
 * competition with a short name: this season's, and next season's once its fixtures are synced.
 * A season gets one such league at most (a unique index), so running it again changes nothing.
 * Returns the leagues it made.
 */
export const makeCompetitionLeagues = async (
  db: Database,
  now: Date,
): Promise<MadeCompetitionLeague[]> => {
  const today = now.toISOString().slice(0, 10);
  const missing = await db
    .select({
      seasonId: seasons.id,
      seasonName: seasons.name,
      shortName: competitions.shortName,
    })
    .from(seasons)
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .where(
      and(
        isNotNull(competitions.shortName),
        gte(seasons.endsOn, today),
        notExists(
          db
            .select({ id: pools.id })
            .from(pools)
            .where(and(eq(pools.seasonId, seasons.id), eq(pools.kind, 'competition'))),
        ),
      ),
    )
    .orderBy(asc(seasons.startsOn));

  const made: MadeCompetitionLeague[] = [];
  for (const season of missing) {
    if (season.shortName === null) continue;
    const name = season.shortName;
    const created = await db.transaction(async (tx) => {
      const [pool] = await tx
        .insert(pools)
        .values({
          seasonId: season.seasonId,
          name,
          kind: 'competition',
          // Kept because every league has one, but never shown, and joining by code refuses it.
          inviteCode: newInviteCode(),
          createdBy: null,
          createdAt: now,
        })
        // Another run made it a moment ago: leave theirs.
        .onConflictDoNothing()
        .returning({ id: pools.id });
      if (!pool) return undefined;
      await tx.insert(poolRules).values({ poolId: pool.id, ...COMPETITION_LEAGUE_RULES });
      return pool.id;
    });
    if (created !== undefined) made.push({ poolId: created, name, seasonName: season.seasonName });
  }
  return made;
};

/**
 * Whether a name is taken by a competition: its name or its short name, ignoring case and spaces
 * at the ends. Nobody can give a league such a name (#450), so EPL can't be copied.
 */
export const isCompetitionName = async (db: Database, name: string): Promise<boolean> => {
  const wanted = name.trim().toLowerCase();
  if (wanted === '') return false;
  const [row] = await db
    .select({ id: competitions.id })
    .from(competitions)
    .where(
      or(
        sql`lower(trim(${competitions.name})) = ${wanted}`,
        sql`lower(trim(${competitions.shortName})) = ${wanted}`,
      ),
    )
    .limit(1);
  return row !== undefined;
};

/**
 * The competition leagues a person can join, for the Leagues tab: those of seasons that haven't
 * ended, which they aren't in yet.
 */
export const listCompetitionLeaguesToJoin = async (db: Database, userId: string, now: Date) => {
  const today = now.toISOString().slice(0, 10);
  const rows = await db
    .select({
      poolId: pools.id,
      poolName: pools.name,
      seasonId: pools.seasonId,
      competitionName: competitions.name,
      competitionSlug: competitions.slug,
      seasonName: seasons.name,
    })
    .from(pools)
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
    .where(
      and(
        eq(pools.kind, 'competition'),
        gte(seasons.endsOn, today),
        notExists(
          db
            .select({ id: memberships.id })
            .from(memberships)
            .where(
              and(
                eq(memberships.poolId, pools.id),
                eq(memberships.userId, userId),
                eq(memberships.status, 'active'),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(seasons.startsOn), asc(pools.name));

  const open = await Promise.all(
    rows.map(async (row) => ((await isSeasonFinished(db, row.seasonId)) ? undefined : row)),
  );
  return open.filter((row) => row !== undefined).map(({ seasonId: _seasonId, ...row }) => row);
};

export type CompetitionLeagueToJoin = Awaited<
  ReturnType<typeof listCompetitionLeaguesToJoin>
>[number];

export type JoinCompetitionLeagueResult =
  | 'joined'
  /** Already in it: nothing to do. */
  | 'member'
  /** Its season is over, so nobody new can join. */
  | 'closed'
  /** No such league, or it is a private one (joined only with its invite link). */
  | 'not-found';

/**
 * Joins a competition league at once, with no approval (#450). Safe to repeat. A player who was
 * in it before (only possible once its season ended, and then joining is closed) keeps their row.
 */
export const joinCompetitionLeague = (
  db: Database,
  { poolId, userId, now }: { poolId: string; userId: string; now: Date },
): Promise<JoinCompetitionLeagueResult> =>
  db.transaction(async (tx) => {
    const [pool] = await tx
      .select({ id: pools.id, seasonId: pools.seasonId })
      .from(pools)
      .where(and(eq(pools.id, poolId), eq(pools.kind, 'competition')));
    if (!pool) return 'not-found';

    const [existing] = await tx
      .select({ id: memberships.id, status: memberships.status })
      .from(memberships)
      .where(and(eq(memberships.poolId, pool.id), eq(memberships.userId, userId)));
    if (existing?.status === 'active') return 'member';
    if (await isSeasonFinished(tx, pool.seasonId)) return 'closed';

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
          role: 'player',
          status: 'active',
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        // Two taps at once: the first one joined.
        .onConflictDoNothing();
    }
    return 'joined';
  });

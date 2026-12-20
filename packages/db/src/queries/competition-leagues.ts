import { and, asc, eq, gte, isNotNull, notExists, or, sql } from 'drizzle-orm';

import { competitions, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { newInviteCode } from './invite-code.ts';
import { isSeasonFinished } from './season-end.ts';

import type { Database } from '../database.ts';

/**
 * How a competition league scores: score picks (#467), over the whole season.
 */
export const COMPETITION_LEAGUE_RULES = {
  pickStyle: 'score',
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
 * Every player is added to a league it makes (#471). Returns the leagues it made.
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
  if (made.length > 0) await addPlayersToCompetitionLeagues(db, { now });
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
 * Puts players in every competition league whose season is still open (#471): everyone is in
 * EPL, with no tap. Only players who finished the welcome step, and only one player when
 * `userId` is given. A player who has a row already keeps it. Returns how many were added.
 */
export const addPlayersToCompetitionLeagues = async (
  db: Database,
  { now, userId }: { readonly now: Date; readonly userId?: string },
): Promise<number> => {
  const today = now.toISOString().slice(0, 10);
  const leagues = await db
    .select({ poolId: pools.id, seasonId: pools.seasonId })
    .from(pools)
    .innerJoin(seasons, eq(seasons.id, pools.seasonId))
    .where(and(eq(pools.kind, 'competition'), gte(seasons.endsOn, today)));
  let added = 0;
  for (const league of leagues) {
    if (await isSeasonFinished(db, league.seasonId)) continue;
    const players = await db
      .select({ userId: users.id })
      .from(users)
      .where(
        and(isNotNull(users.onboardedAt), userId === undefined ? undefined : eq(users.id, userId)),
      );
    if (players.length === 0) continue;
    const rows = await db
      .insert(memberships)
      .values(
        players.map((player) => ({
          poolId: league.poolId,
          userId: player.userId,
          role: 'player' as const,
          status: 'active' as const,
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .onConflictDoNothing()
      .returning({ id: memberships.id });
    added += rows.length;
  }
  return added;
};

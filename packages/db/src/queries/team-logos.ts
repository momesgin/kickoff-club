import { and, asc, eq, inArray, sql } from 'drizzle-orm';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { pools } from '../schema/pools.ts';
import { poolTeamLogos, teamLogos } from '../schema/team-logos.ts';
import { teams } from '../schema/teams.ts';

import type { Database } from '../database.ts';

export { MAX_TEAM_LOGO_BYTES } from '../schema/team-logos.ts';

export type TeamLogoType = 'image/png' | 'image/webp';

/**
 * The teams playing in a pool's season (#211), in name order, each with its logo's version when
 * the pool has one. The version changes whenever the logo does, so it can go in the image URL.
 */
export const listPoolTeams = async (db: Database, poolId: string) => {
  const [pool] = await db
    .select({ seasonId: pools.seasonId })
    .from(pools)
    .where(eq(pools.id, poolId));
  if (!pool) return [];

  const playsInSeason = sql`exists (
    select 1 from ${matches}
    inner join ${rounds} on ${rounds.id} = ${matches.roundId}
    where ${rounds.seasonId} = ${pool.seasonId}
      and (${matches.homeTeamId} = ${teams.id} or ${matches.awayTeamId} = ${teams.id})
  )`;

  const rows = await db
    .select({
      id: teams.id,
      name: teams.name,
      shortName: teams.shortName,
      code: teams.code,
      mainColour: teams.mainColour,
      backupColour: teams.backupColour,
      logoUpdatedAt: poolTeamLogos.updatedAt,
    })
    .from(teams)
    .leftJoin(
      poolTeamLogos,
      and(eq(poolTeamLogos.teamId, teams.id), eq(poolTeamLogos.poolId, poolId)),
    )
    .where(playsInSeason)
    .orderBy(asc(sql`lower(${teams.name})`), asc(teams.id));

  return rows.map(({ logoUpdatedAt, ...team }) => ({
    ...team,
    logoVersion: logoUpdatedAt === null ? null : String(logoUpdatedAt.getTime()),
  }));
};

export type PoolTeam = Awaited<ReturnType<typeof listPoolTeams>>[number];

/** Which teams have a logo in a pool, and each logo's version (for its URL). */
export const listPoolLogoVersions = async (
  db: Database,
  poolId: string,
): Promise<Map<string, string>> => {
  const rows = await db
    .select({ teamId: poolTeamLogos.teamId, updatedAt: poolTeamLogos.updatedAt })
    .from(poolTeamLogos)
    .where(eq(poolTeamLogos.poolId, poolId));
  return new Map(rows.map((row) => [row.teamId, String(row.updatedAt.getTime())]));
};

/** One team's logo in a pool, with its bytes, or null when it has none. */
export const findPoolTeamLogo = async (db: Database, poolId: string, teamId: string) => {
  const [row] = await db
    .select({
      image: poolTeamLogos.image,
      contentType: poolTeamLogos.contentType,
      updatedAt: poolTeamLogos.updatedAt,
    })
    .from(poolTeamLogos)
    .where(and(eq(poolTeamLogos.poolId, poolId), eq(poolTeamLogos.teamId, teamId)));
  if (!row) return null;
  return {
    image: new Uint8Array(row.image),
    contentType: row.contentType as TeamLogoType,
    version: String(row.updatedAt.getTime()),
  };
};

export interface TeamLogoUpload {
  teamId: string;
  image: Uint8Array;
  contentType: TeamLogoType;
}

/**
 * Saves logos for a pool, replacing any a team already had (the admin only; callers check).
 * Teams that don't play in the pool's season are skipped. Returns how many were saved.
 */
export const savePoolTeamLogos = async (
  db: Database,
  {
    poolId,
    uploadedBy,
    logos,
    now,
  }: { poolId: string; uploadedBy: string; logos: TeamLogoUpload[]; now: Date },
): Promise<number> => {
  if (logos.length === 0) return 0;
  const playing = new Set((await listPoolTeams(db, poolId)).map((team) => team.id));
  // The last file for a team wins, as if the admin replaced it.
  const byTeam = new Map(
    logos.filter((logo) => playing.has(logo.teamId)).map((logo) => [logo.teamId, logo]),
  );
  if (byTeam.size === 0) return 0;

  await db
    .insert(poolTeamLogos)
    .values(
      [...byTeam.values()].map((logo) => ({
        poolId,
        teamId: logo.teamId,
        image: logo.image,
        contentType: logo.contentType,
        uploadedBy,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: [poolTeamLogos.poolId, poolTeamLogos.teamId],
      set: {
        image: sql`excluded.image`,
        contentType: sql`excluded.content_type`,
        uploadedBy: sql`excluded.uploaded_by`,
        updatedAt: now,
      },
    });
  return byTeam.size;
};

/** Takes logos off a pool, so those teams show their shirts again. No team ids removes them all. */
export const removePoolTeamLogos = async (
  db: Database,
  poolId: string,
  teamIds?: string[],
): Promise<number> => {
  if (teamIds?.length === 0) return 0;
  const removed = await db
    .delete(poolTeamLogos)
    .where(
      teamIds === undefined
        ? eq(poolTeamLogos.poolId, poolId)
        : and(eq(poolTeamLogos.poolId, poolId), inArray(poolTeamLogos.teamId, teamIds)),
    )
    .returning({ teamId: poolTeamLogos.teamId });
  return removed.length;
};

/**
 * Which teams have their own logo (#511), and each logo's version (for its URL). A team's own
 * logo shows in every league that has none of its own for that team.
 */
export const listTeamLogoVersions = async (db: Database): Promise<Map<string, string>> => {
  const rows = await db
    .select({ teamId: teamLogos.teamId, updatedAt: teamLogos.updatedAt })
    .from(teamLogos);
  return new Map(rows.map((row) => [row.teamId, String(row.updatedAt.getTime())]));
};

/** A team's own logo, with its bytes, or null when it has none. */
export const findTeamLogo = async (db: Database, teamId: string) => {
  const [row] = await db
    .select({
      image: teamLogos.image,
      contentType: teamLogos.contentType,
      updatedAt: teamLogos.updatedAt,
    })
    .from(teamLogos)
    .where(eq(teamLogos.teamId, teamId));
  if (!row) return null;
  return {
    image: new Uint8Array(row.image),
    contentType: row.contentType as TeamLogoType,
    version: String(row.updatedAt.getTime()),
  };
};

/**
 * Saves teams' own logos from a competition league's manage page (the admin only; callers check),
 * replacing any a team already had. Only the teams playing in that league's season are saved.
 * Returns how many were saved.
 */
export const upsertTeamLogos = async (
  db: Database,
  {
    poolId,
    uploadedBy,
    logos,
    now,
  }: { poolId: string; uploadedBy: string; logos: TeamLogoUpload[]; now: Date },
): Promise<number> => {
  if (logos.length === 0) return 0;
  const playing = new Set((await listPoolTeams(db, poolId)).map((team) => team.id));
  // The last file for a team wins, as if the admin replaced it.
  const byTeam = new Map(
    logos.filter((logo) => playing.has(logo.teamId)).map((logo) => [logo.teamId, logo]),
  );
  if (byTeam.size === 0) return 0;

  await db
    .insert(teamLogos)
    .values(
      [...byTeam.values()].map((logo) => ({
        teamId: logo.teamId,
        image: logo.image,
        contentType: logo.contentType,
        uploadedBy,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: teamLogos.teamId,
      set: {
        image: sql`excluded.image`,
        contentType: sql`excluded.content_type`,
        uploadedBy: sql`excluded.uploaded_by`,
        updatedAt: now,
      },
    });
  return byTeam.size;
};

/** Takes teams' own logos off, so they show their shirts again. Returns how many were removed. */
export const deleteTeamLogos = async (
  db: Database,
  teamIds: readonly string[],
): Promise<number> => {
  if (teamIds.length === 0) return 0;
  const removed = await db
    .delete(teamLogos)
    .where(inArray(teamLogos.teamId, [...teamIds]))
    .returning({ teamId: teamLogos.teamId });
  return removed.length;
};

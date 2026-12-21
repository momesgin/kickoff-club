import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { MAX_TEAM_LOGO_BYTES, poolTeamLogos, teamLogos } from '../schema/team-logos.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  deleteTeamLogos,
  findPoolTeamLogo,
  findTeamLogo,
  listPoolLogoVersions,
  listPoolTeams,
  listTeamLogoVersions,
  removePoolTeamLogos,
  savePoolTeamLogos,
  upsertTeamLogos,
} from './team-logos.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-12T12:00:00Z');
const later = new Date('2026-12-12T13:00:00Z');
const png = (byte: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, byte]);

describe('team logo queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async () => {
    const round = await make.round(1);
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    const villa = await make.team({ name: 'Aston Villa' });
    const arsenal = await make.team({ name: 'Arsenal' });
    const chelsea = await make.team({ name: 'Chelsea' });
    await make.match({
      roundId: round.id,
      kickoffAt: now,
      homeTeamId: villa.id,
      awayTeamId: arsenal.id,
    });
    await make.match({
      roundId: round.id,
      kickoffAt: now,
      homeTeamId: arsenal.id,
      awayTeamId: chelsea.id,
    });
    // A team in another season isn't one of this pool's teams.
    const elsewhere = await make.round(1);
    const stranger = await make.team({ name: 'Elsewhere' });
    await make.match({ roundId: elsewhere.id, kickoffAt: now, homeTeamId: stranger.id });
    return { pool, admin, villa, arsenal, chelsea, stranger };
  };

  it("lists the season's teams once each, in name order, with no logos yet", async () => {
    const { pool } = await setUp();
    const teams = await listPoolTeams(connection.db, pool.id);
    expect(teams.map((team) => [team.name, team.logoVersion])).toEqual([
      ['Arsenal', null],
      ['Aston Villa', null],
      ['Chelsea', null],
    ]);
  });

  it('saves, replaces and reads logos, and skips teams outside the season', async () => {
    const { pool, admin, arsenal, chelsea, stranger } = await setUp();
    const saved = await savePoolTeamLogos(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      now,
      logos: [
        { teamId: arsenal.id, image: png(1), contentType: 'image/png' },
        { teamId: stranger.id, image: png(2), contentType: 'image/png' },
        { teamId: chelsea.id, image: png(3), contentType: 'image/webp' },
        // The later file for the same team wins.
        { teamId: chelsea.id, image: png(4), contentType: 'image/png' },
      ],
    });
    expect(saved).toBe(2);

    expect(await findPoolTeamLogo(connection.db, pool.id, chelsea.id)).toEqual({
      image: png(4),
      contentType: 'image/png',
      version: String(now.getTime()),
    });
    expect(await findPoolTeamLogo(connection.db, pool.id, stranger.id)).toBeNull();

    await savePoolTeamLogos(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      now: later,
      logos: [{ teamId: arsenal.id, image: png(5), contentType: 'image/webp' }],
    });
    const versions = await listPoolLogoVersions(connection.db, pool.id);
    expect(versions).toEqual(
      new Map([
        [arsenal.id, String(later.getTime())],
        [chelsea.id, String(now.getTime())],
      ]),
    );
    const teams = await listPoolTeams(connection.db, pool.id);
    expect(teams.find((team) => team.id === arsenal.id)?.logoVersion).toBe(String(later.getTime()));
  });

  it("keeps each pool's logos to itself", async () => {
    const { pool, admin, arsenal } = await setUp();
    const other = await make.pool(pool.seasonId, admin.id);
    await savePoolTeamLogos(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      now,
      logos: [{ teamId: arsenal.id, image: png(1), contentType: 'image/png' }],
    });
    expect(await findPoolTeamLogo(connection.db, other.id, arsenal.id)).toBeNull();
    expect((await listPoolLogoVersions(connection.db, other.id)).size).toBe(0);
  });

  it('removes one logo or all of them', async () => {
    const { pool, admin, arsenal, chelsea, villa } = await setUp();
    await savePoolTeamLogos(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      now,
      logos: [arsenal, chelsea, villa].map((team) => ({
        teamId: team.id,
        image: png(1),
        contentType: 'image/png' as const,
      })),
    });
    expect(await removePoolTeamLogos(connection.db, pool.id, [arsenal.id])).toBe(1);
    expect(await removePoolTeamLogos(connection.db, pool.id, [])).toBe(0);
    expect((await listPoolLogoVersions(connection.db, pool.id)).size).toBe(2);
    expect(await removePoolTeamLogos(connection.db, pool.id)).toBe(2);
    expect((await listPoolLogoVersions(connection.db, pool.id)).size).toBe(0);
  });

  it('refuses images that are too big or of another type', async () => {
    const { pool, admin, arsenal } = await setUp();
    const row = { poolId: pool.id, teamId: arsenal.id, uploadedBy: admin.id };
    await expect(
      connection.db.insert(poolTeamLogos).values({
        ...row,
        image: new Uint8Array(MAX_TEAM_LOGO_BYTES + 1),
        contentType: 'image/png',
      }),
    ).rejects.toThrow();
    await expect(
      connection.db
        .insert(poolTeamLogos)
        .values({ ...row, image: png(1), contentType: 'image/svg+xml' }),
    ).rejects.toThrow();
  });

  it("saves a team's own logo for every league, and only for the league's own season", async () => {
    const { pool, admin, arsenal, chelsea, stranger } = await setUp();
    const saved = await upsertTeamLogos(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      now,
      logos: [
        { teamId: arsenal.id, image: png(1), contentType: 'image/png' },
        { teamId: stranger.id, image: png(2), contentType: 'image/png' },
        { teamId: chelsea.id, image: png(3), contentType: 'image/webp' },
        // The later file for the same team wins.
        { teamId: chelsea.id, image: png(4), contentType: 'image/png' },
      ],
    });
    expect(saved).toBe(2);
    expect(await findTeamLogo(connection.db, chelsea.id)).toEqual({
      image: png(4),
      contentType: 'image/png',
      version: String(now.getTime()),
    });
    expect(await findTeamLogo(connection.db, stranger.id)).toBeNull();
    // It's the team's, not the league's: the league has no logos of its own.
    expect((await listPoolLogoVersions(connection.db, pool.id)).size).toBe(0);

    await upsertTeamLogos(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      now: later,
      logos: [{ teamId: arsenal.id, image: png(5), contentType: 'image/webp' }],
    });
    const versions = await listTeamLogoVersions(connection.db);
    expect(versions.get(arsenal.id)).toBe(String(later.getTime()));
    expect(versions.get(chelsea.id)).toBe(String(now.getTime()));
    expect(versions.has(stranger.id)).toBe(false);
  });

  it("removes teams' own logos", async () => {
    const { pool, admin, arsenal, chelsea } = await setUp();
    await upsertTeamLogos(connection.db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      now,
      logos: [arsenal, chelsea].map((team) => ({
        teamId: team.id,
        image: png(1),
        contentType: 'image/png' as const,
      })),
    });
    expect(await deleteTeamLogos(connection.db, [])).toBe(0);
    expect(await deleteTeamLogos(connection.db, [arsenal.id])).toBe(1);
    expect(await findTeamLogo(connection.db, arsenal.id)).toBeNull();
    expect(await deleteTeamLogos(connection.db, [arsenal.id, chelsea.id])).toBe(1);
    expect(await findTeamLogo(connection.db, chelsea.id)).toBeNull();
  });

  it("refuses a team's own image that is too big or of another type", async () => {
    const { admin, arsenal } = await setUp();
    const row = { teamId: arsenal.id, uploadedBy: admin.id };
    await expect(
      connection.db.insert(teamLogos).values({
        ...row,
        image: new Uint8Array(MAX_TEAM_LOGO_BYTES + 1),
        contentType: 'image/png',
      }),
    ).rejects.toThrow();
    await expect(
      connection.db.insert(teamLogos).values({ ...row, image: png(1), contentType: 'image/gif' }),
    ).rejects.toThrow();
  });
});

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds, seasons } from '../schema/competitions.ts';
import { poolLogos } from '../schema/pool-logos.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { poolTeamLogos } from '../schema/team-logos.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  countCarriedPlayers,
  findNextSeason,
  findNextSeasonPool,
  startNextSeason,
} from './next-season.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2027-07-01T12:00:00Z');
const image = new Uint8Array([137, 80, 78, 71]);

describe('next season', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A pool whose 2026/27 season is over, and a 2027/28 season with its fixtures out. */
  const setup = async ({ nextFixtures = true } = {}) => {
    const { db } = connection;
    const last = await make.round(1);
    const played = new Date('2027-05-23T15:00:00Z');
    await db.update(rounds).set({ lockedAt: played }).where(eq(rounds.id, last.id));
    const team = await make.team();
    await make.match({
      roundId: last.id,
      kickoffAt: played,
      status: 'finished',
      homeTeamId: team.id,
    });

    const [old] = await db.select().from(seasons).where(eq(seasons.id, last.seasonId));
    if (!old) throw new Error('No season');
    const [next] = await db
      .insert(seasons)
      .values({
        competitionId: old.competitionId,
        name: '2027/28',
        startsOn: '2027-08-14',
        endsOn: '2028-05-21',
      })
      .returning();
    if (!next) throw new Error('No next season');
    if (nextFixtures) {
      const [first] = await db.insert(rounds).values({ seasonId: next.id, number: 1 }).returning();
      if (!first) throw new Error('No round');
      await make.match({ roundId: first.id, kickoffAt: new Date('2027-08-14T14:00:00Z') });
    }

    const mo = await make.user('Mo');
    const sara = await make.user('Sara');
    const kaveh = await make.user('Kaveh');
    const pool = await make.pool(last.seasonId, mo.id);
    await db
      .update(pools)
      .set({ description: 'Fridays at the pub', prizeNote: '£20 each', joinApproval: true })
      .where(eq(pools.id, pool.id));
    await db
      .update(poolRules)
      .set({ pickStyle: 'home_away', pointsPerCorrectPick: 3, startsFromRoundId: last.id })
      .where(eq(poolRules.poolId, pool.id));
    await make.membership({ poolId: pool.id, userId: mo.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: sara.id });
    await make.membership({ poolId: pool.id, userId: kaveh.id, role: 'co_admin' });
    await make.membership({ poolId: pool.id, userId: (await make.user()).id, status: 'left' });
    await make.membership({ poolId: pool.id, placeholderName: 'Ali F' });
    await db.insert(poolLogos).values({ poolId: pool.id, image, contentType: 'image/png' });
    await db
      .insert(poolTeamLogos)
      .values({ poolId: pool.id, teamId: team.id, image, contentType: 'image/webp' });
    return { pool, mo, sara, kaveh, next };
  };

  it('finds the next season once its fixtures are out', async () => {
    const { pool, next } = await setup();
    expect(await findNextSeason(connection.db, pool.id, '2027-07-01')).toEqual({
      seasonId: next.id,
      seasonName: '2027/28',
    });
  });

  it('finds no next season before its fixtures are out', async () => {
    const { pool } = await setup({ nextFixtures: false });
    expect(await findNextSeason(connection.db, pool.id, '2027-07-01')).toBeUndefined();
  });

  it('copies the pool, its rules, logos and active players into the next season', async () => {
    const { db } = connection;
    const { pool, mo, sara, kaveh, next } = await setup();
    expect(await countCarriedPlayers(db, pool.id)).toBe(3);
    const result = await startNextSeason(db, { poolId: pool.id, adminId: mo.id, now });
    if (result.status !== 'started') throw new Error(`Not started: ${result.status}`);
    expect(result.seasonName).toBe('2027/28');
    expect(result.players.map((player) => player.email).sort()).toEqual(
      [sara.email, kaveh.email].sort(),
    );

    const [created] = await db.select().from(pools).where(eq(pools.id, result.poolId));
    expect(created).toMatchObject({
      seasonId: next.id,
      name: pool.name,
      description: 'Fridays at the pub',
      prizeNote: '£20 each',
      joinApproval: true,
      previousPoolId: pool.id,
      createdBy: mo.id,
    });
    expect(created?.inviteCode).not.toBe(pool.inviteCode);

    const [rules] = await db.select().from(poolRules).where(eq(poolRules.poolId, result.poolId));
    // Score picks, also after a home or away season (#470).
    expect(rules).toMatchObject({
      pickStyle: 'score',
      startsFromRoundId: null,
      lockedAt: null,
    });

    const members = await db
      .select({ userId: memberships.userId, role: memberships.role, status: memberships.status })
      .from(memberships)
      .where(eq(memberships.poolId, result.poolId));
    expect(members).toHaveLength(3);
    expect(members).toEqual(
      expect.arrayContaining([
        { userId: mo.id, role: 'admin', status: 'active' },
        { userId: sara.id, role: 'player', status: 'active' },
        { userId: kaveh.id, role: 'co_admin', status: 'active' },
      ]),
    );

    expect(
      await db.select().from(poolLogos).where(eq(poolLogos.poolId, result.poolId)),
    ).toHaveLength(1);
    expect(
      await db.select().from(poolTeamLogos).where(eq(poolTeamLogos.poolId, result.poolId)),
    ).toHaveLength(1);
    expect(await findNextSeasonPool(db, pool.id)).toEqual({
      poolId: result.poolId,
      seasonName: '2027/28',
    });
  });

  it('starts the next season only once', async () => {
    const { pool, mo } = await setup();
    const input = { poolId: pool.id, adminId: mo.id, now };
    const [first, second] = await Promise.all([
      startNextSeason(connection.db, input),
      startNextSeason(connection.db, input),
    ]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual(['already-started', 'started']);
  });

  it('is the admin’s alone', async () => {
    const { pool, kaveh } = await setup();
    expect(
      await startNextSeason(connection.db, { poolId: pool.id, adminId: kaveh.id, now }),
    ).toEqual({ status: 'not-admin' });
  });

  it('waits until the season is over and the next one is out', async () => {
    const { db } = connection;
    const { pool, mo } = await setup({ nextFixtures: false });
    const input = { poolId: pool.id, adminId: mo.id, now };
    expect(await startNextSeason(db, input)).toEqual({ status: 'no-next-season' });

    const open = await make.round(1);
    await make.match({ roundId: open.id, kickoffAt: new Date('2027-08-14T14:00:00Z') });
    const live = await make.pool(open.seasonId, mo.id);
    await make.membership({ poolId: live.id, userId: mo.id, role: 'admin' });
    expect(await startNextSeason(db, { ...input, poolId: live.id })).toEqual({
      status: 'not-finished',
    });
  });
});

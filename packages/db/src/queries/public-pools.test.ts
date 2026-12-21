import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { memberships, pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { isPublicPool, joinPublicPool, searchPublicPools } from './public-pools.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');
const today = '2026-12-10';

describe('public league queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A league in a new season with a match still to play, its admin and `players` more players. */
  const league = async (name: string, visibility: 'private' | 'public', players = 0) => {
    const round = await make.round();
    const [home, away] = [await make.team(), await make.team()];
    await make.match({
      roundId: round.id,
      kickoffAt: new Date('2026-12-12T15:00:00Z'),
      homeTeamId: home.id,
      awayTeamId: away.id,
    });
    const admin = await make.user();
    const pool = await make.pool(round.seasonId, admin.id);
    await connection.db.update(pools).set({ name, visibility }).where(eq(pools.id, pool.id));
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    for (let index = 0; index < players; index += 1) {
      await make.membership({ poolId: pool.id, userId: (await make.user()).id });
    }
    return { ...pool, roundId: round.id };
  };

  const statusOf = async (poolId: string, userId: string) => {
    const [row] = await connection.db
      .select({ status: memberships.status })
      .from(memberships)
      .where(and(eq(memberships.poolId, poolId), eq(memberships.userId, userId)));
    return row?.status;
  };

  it('finds public leagues by any part of the name, the biggest first, never private ones', async () => {
    const small = await league('Zebra Sunshine', 'public');
    const big = await league('zebra sundays', 'public', 2);
    await league('Zebra Sun Private', 'private', 5);
    const me = await make.user();

    const found = await searchPublicPools(connection.db, { userId: me.id, query: ' SUN ', today });
    const zebras = found.filter((pool) => pool.poolName.toLowerCase().startsWith('zebra'));
    expect(zebras).toEqual([
      expect.objectContaining({ poolId: big.id, playerCount: 3, logoVersion: null }),
      expect.objectContaining({ poolId: small.id, playerCount: 1, competitionName: 'Test League' }),
    ]);
  });

  it('leaves out leagues you are in, and treats % and _ as plain text', async () => {
    const pool = await league('Quokka 100% Club', 'public');
    await league('Quokka 1000 Club', 'public');
    const me = await make.user();
    const names = async (query: string) =>
      (await searchPublicPools(connection.db, { userId: me.id, query, today })).map(
        (row) => row.poolName,
      );

    expect(await names('quokka 100%')).toEqual(['Quokka 100% Club']);
    await make.membership({ poolId: pool.id, userId: me.id });
    expect(await names('quokka 100%')).toEqual([]);
  });

  it('leaves out leagues whose season is over', async () => {
    const pool = await league('Wombat Finished', 'public');
    await connection.db
      .update(matches)
      .set({ status: 'finished' })
      .where(eq(matches.roundId, pool.roundId));
    await connection.db.update(rounds).set({ lockedAt: now }).where(eq(rounds.id, pool.roundId));
    const me = await make.user();
    expect(
      await searchPublicPools(connection.db, { userId: me.id, query: 'wombat', today }),
    ).toEqual([]);
    expect(await joinPublicPool(connection.db, { poolId: pool.id, userId: me.id, now })).toEqual({
      status: 'closed',
      poolId: pool.id,
    });
  });

  it('joins a public league at once and safely twice, and refuses a private one', async () => {
    const open = await league('Open Door', 'public');
    const closed = await league('Closed Door', 'private');
    const me = await make.user();

    expect(await isPublicPool(connection.db, open.id)).toBe(true);
    expect(await isPublicPool(connection.db, closed.id)).toBe(false);
    expect(await joinPublicPool(connection.db, { poolId: open.id, userId: me.id, now })).toEqual({
      status: 'joined',
      poolId: open.id,
    });
    expect(await statusOf(open.id, me.id)).toBe('active');
    expect(await joinPublicPool(connection.db, { poolId: open.id, userId: me.id, now })).toEqual({
      status: 'member',
      poolId: open.id,
    });
    expect(await joinPublicPool(connection.db, { poolId: closed.id, userId: me.id, now })).toEqual({
      status: 'not-found',
    });
    expect(await statusOf(closed.id, me.id)).toBeUndefined();
  });

  it('brings back someone who left, as a player', async () => {
    const open = await league('Back Again', 'public');
    const me = await make.user();
    await make.membership({ poolId: open.id, userId: me.id, status: 'left', role: 'co_admin' });

    await joinPublicPool(connection.db, { poolId: open.id, userId: me.id, now });
    const [row] = await connection.db
      .select({ status: memberships.status, role: memberships.role })
      .from(memberships)
      .where(and(eq(memberships.poolId, open.id), eq(memberships.userId, me.id)));
    expect(row).toEqual({ status: 'active', role: 'player' });
  });
});

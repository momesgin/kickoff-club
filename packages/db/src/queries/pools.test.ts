import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { listMyPlaces, listPoolSummaries } from './pools.ts';

import type { DatabaseConnection } from '../database.ts';

describe('listPoolSummaries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('describes each active pool with its active player count and rules', async () => {
    const round = await make.round();
    const me = await make.user();
    const pool = await make.pool(round.seasonId, me.id);
    await make.membership({ poolId: pool.id, userId: me.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: (await make.user()).id });
    await make.membership({ poolId: pool.id, placeholderName: 'Imported Ira' });
    await make.membership({ poolId: pool.id, userId: (await make.user()).id, status: 'left' });
    const gone = await make.pool(round.seasonId, me.id);
    await make.membership({ poolId: gone.id, userId: me.id, status: 'left' });

    await expect(listPoolSummaries(connection.db, me.id)).resolves.toEqual([
      {
        poolId: pool.id,
        poolName: 'Friday Five-a-side',
        poolKind: 'private',
        competitionName: 'Test League',
        competitionSlug: expect.any(String) as string,
        seasonName: '2026/27',
        role: 'admin',
        playerCount: 3,
        pickStyle: 'home_away',
        pointsPerCorrectPick: 1,
        missedPickPoints: 0,
        logoVersion: null,
      },
    ]);
  });
});

describe('listMyPlaces', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('gives your place after the latest scored round of each active pool', async () => {
    const first = await make.round(1);
    const [second] = await connection.db
      .insert(rounds)
      .values({ seasonId: first.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('round not created');
    const me = await make.user();
    const rival = await make.user();
    const pool = await make.pool(first.seasonId, me.id);
    const mine = await make.membership({ poolId: pool.id, userId: me.id });
    const theirs = await make.membership({ poolId: pool.id, userId: rival.id });
    const quiet = await make.pool(first.seasonId, me.id);
    await make.membership({ poolId: quiet.id, userId: me.id });
    const gone = await make.pool(first.seasonId, me.id);
    const left = await make.membership({ poolId: gone.id, userId: me.id, status: 'left' });

    const row = { poolId: pool.id, wrong: 0, missed: 0, correct: 0, roundPoints: 0 };
    await connection.db.insert(roundStandings).values([
      { ...row, roundId: first.id, membershipId: mine.id, totalPoints: 3, rank: 1 },
      { ...row, roundId: first.id, membershipId: theirs.id, totalPoints: 1, rank: 2 },
      // Round 2 inserted second so the order of rows can't decide which round counts.
      { ...row, roundId: second.id, membershipId: mine.id, totalPoints: 5, rank: 1 },
      { ...row, roundId: second.id, membershipId: theirs.id, totalPoints: 5, rank: 1 },
      {
        ...row,
        poolId: gone.id,
        roundId: first.id,
        membershipId: left.id,
        totalPoints: 9,
        rank: 1,
      },
    ]);

    await expect(listMyPlaces(connection.db, me.id)).resolves.toEqual([
      { poolId: pool.id, rank: 1, totalPoints: 5, shared: true },
    ]);
  });
});

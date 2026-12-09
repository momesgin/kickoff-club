import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, fixtures } from '../testing/index.ts';
import { listPoolSummaries } from './pools.ts';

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
        competitionName: 'Test League',
        seasonName: '2026/27',
        role: 'admin',
        playerCount: 3,
        pickStyle: 'home_away',
        pointsPerCorrectPick: 1,
        missedPickPoints: 0,
      },
    ]);
  });
});

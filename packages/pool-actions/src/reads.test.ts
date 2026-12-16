import { createTestDatabase, fixtures as make } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ActionError, fixtures, myPools } from './index.ts';

import type { ActionContext } from './index.ts';
import type { DatabaseConnection } from '@kickoff/db';

// The MCP server's tests cover each read in full. These check the rule every action shares:
// a person only reaches the pools they are in.
describe('league reads', () => {
  let connection: DatabaseConnection;
  let ana: ActionContext;
  let ben: ActionContext;
  let poolId: string;

  beforeAll(async () => {
    connection = await createTestDatabase();
    const { db } = connection;
    const fixture = make(db);
    const round = await fixture.round(1);
    const anaUser = await fixture.user('Ana');
    const benUser = await fixture.user('Ben');
    const pool = await fixture.pool(round.seasonId, anaUser.id);
    await fixture.membership({ poolId: pool.id, userId: anaUser.id, role: 'admin' });
    poolId = pool.id;
    const now = () => new Date('2026-08-27T12:00:00Z');
    ana = { db, userId: anaUser.id, now };
    ben = { db, userId: benUser.id, now };
  });

  afterAll(async () => {
    await connection.close();
  });

  it('lists only the leagues the person is in', async () => {
    expect(await myPools(ana)).toMatchObject([{ poolId, role: 'admin' }]);
    expect(await myPools(ben)).toEqual([]);
  });

  it('refuses a league the person is not in, with a message they can act on', async () => {
    await expect(fixtures(ben, poolId)).rejects.toThrow(ActionError);
    await expect(fixtures(ben, poolId)).rejects.toThrow('You are not in a league with that id');
  });

  it('refuses a round that does not exist', async () => {
    await expect(fixtures(ana, poolId, 9)).rejects.toThrow(ActionError);
  });
});

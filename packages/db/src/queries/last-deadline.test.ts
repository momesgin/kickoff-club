import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { getLastDeadline } from './last-deadline.ts';

import type { DatabaseConnection } from '../database.ts';

describe('getLastDeadline', () => {
  let connection: DatabaseConnection;

  beforeAll(async () => {
    connection = await createTestDatabase();
  });

  afterAll(async () => {
    await connection.close();
  });

  it('gives the newest deadline that has passed', async () => {
    const make = fixtures(connection.db);
    const first = await make.round(1);
    const second = await make.nextRound(first.seasonId, 2);
    await make.nextRound(first.seasonId, 3);
    await expect(getLastDeadline(connection.db)).resolves.toBeNull();

    const lock = (id: string, at: string) =>
      connection.db
        .update(rounds)
        .set({ lockedAt: new Date(at) })
        .where(eq(rounds.id, id));
    await lock(second.id, '2026-08-29T11:30:00Z');
    await lock(first.id, '2026-08-22T11:30:00Z');
    await expect(getLastDeadline(connection.db)).resolves.toEqual(new Date('2026-08-29T11:30:00Z'));
  });
});

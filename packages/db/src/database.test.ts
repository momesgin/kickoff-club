import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { isDatabaseReachable } from './health.ts';
import { migrationsFolder } from './paths.ts';
import { createTestDatabase } from './testing/index.ts';

import type { DatabaseConnection } from './database.ts';

describe('test database', () => {
  let connection: DatabaseConnection;

  beforeAll(async () => {
    connection = await createTestDatabase();
  });

  afterAll(async () => {
    await connection.close();
  });

  it('records every applied migration in the journal table', async () => {
    // `execute` is typed `unknown` on the driver-neutral type, so check the shape we expect.
    const result = await connection.db.execute(
      sql`select count(*)::int as count from drizzle.__drizzle_migrations`,
    );
    const { rows } = z.object({ rows: z.tuple([z.object({ count: z.number() })]) }).parse(result);
    expect(rows[0].count).toBeGreaterThanOrEqual(1);
  });

  it('skips migrations that already ran', async () => {
    await expect(connection.migrate(migrationsFolder)).resolves.toBeUndefined();
  });

  it('is reachable while open', async () => {
    await expect(isDatabaseReachable(connection.db)).resolves.toBe(true);
  });
});

describe('isDatabaseReachable', () => {
  it('returns false once the connection is closed', async () => {
    const connection = await createTestDatabase();
    await connection.close();
    await connection.close(); // closing twice is harmless
    await expect(isDatabaseReachable(connection.db)).resolves.toBe(false);
  });
});

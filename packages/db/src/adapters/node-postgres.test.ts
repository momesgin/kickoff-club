import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { isDatabaseReachable } from '../health.ts';
import { migrationsFolder } from '../paths.ts';
import { connectNodePostgres } from './node-postgres.ts';

import type { DatabaseConnection } from '../database.ts';

// Needs a real Postgres server: CI starts one, locally `pnpm db:up` does. Skipped without it.
const testDatabaseUrl = process.env['TEST_DATABASE_URL'];

describe.runIf(testDatabaseUrl)('node-postgres adapter', () => {
  let connection: DatabaseConnection;

  beforeAll(() => {
    connection = connectNodePostgres(testDatabaseUrl ?? '', { maxConnections: 2 });
  });

  afterAll(async () => {
    await connection.close();
  });

  it('applies migrations, and running them again is a no-op', async () => {
    await connection.migrate(migrationsFolder);
    await expect(connection.migrate(migrationsFolder)).resolves.toBeUndefined();
  });

  it('reaches the server', async () => {
    await expect(isDatabaseReachable(connection.db)).resolves.toBe(true);
  });

  it('hands the new pool to onPoolCreated with the idle timeout applied', async () => {
    const seen: unknown[] = [];
    const tidy = connectNodePostgres(testDatabaseUrl ?? '', {
      idleTimeoutMs: 5_000,
      onPoolCreated: (pool) => seen.push(pool.options.idleTimeoutMillis),
    });
    await tidy.close();
    expect(seen).toEqual([5_000]);
  });

  it('reports unreachable after close, and closing twice is harmless', async () => {
    const short = connectNodePostgres(testDatabaseUrl ?? '');
    await short.close();
    await short.close();
    await expect(isDatabaseReachable(short.db)).resolves.toBe(false);
  });
});

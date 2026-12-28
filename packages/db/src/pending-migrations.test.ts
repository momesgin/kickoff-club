import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { connectPglite } from './adapters/pglite.ts';
import { migrationsFolder } from './paths.ts';
import {
  assertBackedUp,
  findPendingMigrations,
  migrationNeedingBackup,
} from './pending-migrations.ts';

import type { DatabaseConnection } from './database.ts';

describe('findPendingMigrations', () => {
  let connection: DatabaseConnection;

  beforeEach(() => {
    connection = connectPglite();
  });

  afterEach(async () => {
    await connection.close();
  });

  it('finds every migration on a new database, with nothing to back up', async () => {
    const pending = await findPendingMigrations(connection.db, migrationsFolder);
    expect(pending.isNewDatabase).toBe(true);
    expect(pending.tags[0]).toBe('0000_baseline');
    expect(migrationNeedingBackup(pending)).toBeUndefined();
  });

  it('finds nothing once they all ran', async () => {
    await connection.migrate(migrationsFolder);
    const pending = await findPendingMigrations(connection.db, migrationsFolder);
    expect(pending).toEqual({ tags: [], isNewDatabase: false });
    expect(migrationNeedingBackup(pending)).toBeUndefined();
  });

  it('finds the migrations of several deploys that never ran, and names the newest', async () => {
    await connection.migrate(migrationsFolder);
    // Back to how the database was before the last two.
    await connection.db.execute(sql`
      delete from drizzle.__drizzle_migrations where created_at in
        (select created_at from drizzle.__drizzle_migrations order by created_at desc limit 2)
    `);
    const pending = await findPendingMigrations(connection.db, migrationsFolder);
    expect(pending.tags).toHaveLength(2);
    expect(migrationNeedingBackup(pending)).toBe(pending.tags[1]);
  });
});

describe('assertBackedUp', () => {
  const pending = { tags: ['0040_a', '0041_b'], isNewDatabase: false };
  const production = { VERCEL_ENV: 'production' };

  it('refuses to migrate production without a copy made for these migrations', () => {
    expect(() => {
      assertBackedUp(pending, production);
    }).toThrow('backed up before 0041_b');
    expect(() => {
      assertBackedUp(pending, { ...production, BACKED_UP_BEFORE: '0040_a' });
    }).toThrow('backed up before 0041_b');
  });

  it.each([
    ['after a copy', pending, { ...production, BACKED_UP_BEFORE: '0041_b' }],
    ['with nothing to apply', { tags: [], isNewDatabase: false }, production],
    ['on a new database', { ...pending, isNewDatabase: true }, production],
    ['on a preview', pending, { VERCEL_ENV: 'preview' }],
    ['on a computer', pending, {}],
  ])('lets migrations run %s', (_case, state, env) => {
    expect(() => {
      assertBackedUp(state, env);
    }).not.toThrow();
  });
});

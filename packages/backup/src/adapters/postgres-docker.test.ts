import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { connectNodePostgres, migrationsFolder, schema } from '@kickoff/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { compareTables } from '../tables.ts';
import { dumpDatabase, restoreDump } from './postgres-docker.ts';

import type { Run } from '../run.ts';

const image = 'postgres:18-alpine';

// Needs Docker and a real Postgres of the same version: CI has both. Skipped without them.
const testDatabaseUrl = process.env['TEST_DATABASE_URL'];

describe.runIf(testDatabaseUrl)('a dump and its restore', () => {
  // Its own database, because other packages' tests use the given one at the same time.
  const own = new URL(testDatabaseUrl ?? 'postgres://unused');
  own.pathname = '/kickoff_backup_test';
  const url = own.href;
  let workFolder: string;

  const onServer = async (command: string) => {
    const connection = connectNodePostgres(testDatabaseUrl ?? '', { maxConnections: 1 });
    await connection.db.execute(command);
    await connection.close();
  };

  beforeAll(async () => {
    await onServer('drop database if exists kickoff_backup_test with (force)');
    await onServer('create database kickoff_backup_test');
    const connection = connectNodePostgres(url, { maxConnections: 1 });
    await connection.migrate(migrationsFolder);
    await connection.db
      .insert(schema.users)
      .values({ name: 'Backup "Test" | Ünï', email: 'backup-test@example.com' });
    await connection.close();
  });

  afterAll(() => onServer('drop database kickoff_backup_test with (force)'));

  beforeEach(async () => {
    workFolder = await mkdtemp(join(tmpdir(), 'kickoff-backup-test-'));
    return () => rm(workFolder, { recursive: true, force: true });
  });

  it('has the same rows in every table', { timeout: 120_000 }, async () => {
    const dump = await dumpDatabase({ url, workFolder, image });
    expect(dump.tables).toMatch(/^public\.users\|1\|[0-9a-f]{32}$/m);
    expect(dump.tables).toContain('drizzle.__drizzle_migrations|');
    expect(dump.tables).not.toContain('backup-test');

    const comparison = compareTables(dump.tables, await restoreDump({ workFolder, image }));
    expect(comparison.problems).toEqual([]);
    expect(comparison.tables).toBeGreaterThan(30);
  });

  it('fails when the dump is damaged', { timeout: 120_000 }, async () => {
    await writeFile(join(workFolder, 'copy.dump'), 'not a dump');
    await expect(restoreDump({ workFolder, image })).rejects.toThrow('pg_restore: error');
  });

  it('fails when the database is out of reach, without showing its address', async () => {
    const wrong = 'postgresql://someone:hidden@127.0.0.1:1/kickoff';
    const error: unknown = await dumpDatabase({ url: wrong, workFolder, image }).catch(
      (reason: unknown) => reason,
    );
    expect(String(error)).toContain('psql: error');
    expect(String(error)).not.toMatch(/someone|hidden|127\.0/);
    await expect(readdir(workFolder)).resolves.toEqual([]);
  });
});

describe('dumpDatabase', () => {
  it('refuses tools of another major version, and keeps the address off the command line', async () => {
    const commands: string[] = [];
    const run: Run = (_program, args) => {
      commands.push(args.join(' '));
      return Promise.resolve('190002\npg_dump (PostgreSQL) 18.1\n');
    };
    const url = 'postgresql://someone:hidden@db.example/kickoff';
    await expect(dumpDatabase({ url, workFolder: '/tmp', image, run })).rejects.toThrow(
      'runs Postgres 19',
    );
    expect(commands).toHaveLength(1);
    expect(commands[0]).not.toContain('hidden');
  });
});

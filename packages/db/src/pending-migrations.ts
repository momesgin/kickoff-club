import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { sql } from 'drizzle-orm';
import { z } from 'zod';

import type { Database } from './database.ts';

const journalSchema = z.object({
  entries: z.array(z.object({ tag: z.string(), when: z.number() })),
});

const oneRow = <Row extends z.ZodType>(row: Row) => z.object({ rows: z.tuple([row]) });

export interface PendingMigrations {
  /** Migrations this database doesn't have yet, oldest first. */
  readonly tags: readonly string[];
  /** Whether no migration ever ran here, so there is no data to lose. */
  readonly isNewDatabase: boolean;
}

/**
 * What `migrate` would apply now. It asks the database and not Git, because a deploy that never
 * ran can leave the migrations of several commits waiting. Same rule as Drizzle's migrator: every
 * migration newer than the last one applied.
 */
export const findPendingMigrations = async (
  db: Database,
  migrationsFolder: string,
): Promise<PendingMigrations> => {
  const journal = journalSchema.parse(
    JSON.parse(await readFile(join(migrationsFolder, 'meta', '_journal.json'), 'utf8')),
  );
  const { rows: tables } = oneRow(z.object({ found: z.boolean() })).parse(
    await db.execute(sql`select to_regclass('drizzle.__drizzle_migrations') is not null as found`),
  );
  let last: number | null = null;
  if (tables[0].found) {
    // As text: it is a bigint, which drivers hand over in different types.
    const { rows } = oneRow(z.object({ last: z.string().nullable() })).parse(
      await db.execute(sql`select max(created_at)::text as last from drizzle.__drizzle_migrations`),
    );
    if (rows[0].last !== null) last = Number(rows[0].last);
  }
  return {
    tags: journal.entries.filter(({ when }) => last === null || when > last).map(({ tag }) => tag),
    isNewDatabase: last === null,
  };
};

/**
 * The newest migration that must wait for a copy of the database, or undefined when nothing has
 * to wait.
 */
export const migrationNeedingBackup = ({
  tags,
  isNewDatabase,
}: PendingMigrations): string | undefined => (isNewDatabase ? undefined : tags.at(-1));

/**
 * Stops a production build from migrating without a copy, however the build was started. The
 * Deploy workflow makes the copy and passes the migration's name as `BACKED_UP_BEFORE`; a deploy
 * from Vercel's dashboard doesn't.
 */
export const assertBackedUp = (
  pending: PendingMigrations,
  env: Readonly<Record<string, string | undefined>>,
): void => {
  const migration = migrationNeedingBackup(pending);
  if (env['VERCEL_ENV'] !== 'production' || migration === undefined) return;
  if (env['BACKED_UP_BEFORE'] === migration) return;
  throw new Error(
    `The database has to be backed up before ${migration} runs. Deploy with the Deploy workflow in GitHub Actions, which does that first.`,
  );
};

// Tells the Deploy workflow whether the database has to be backed up first, and before which
// migration.
import { appendFile } from 'node:fs/promises';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { migrationsFolder } from '../paths.ts';
import { findPendingMigrations, migrationNeedingBackup } from '../pending-migrations.ts';

const connection = connectNodePostgres(loadDbEnv().DATABASE_URL, { maxConnections: 1 });
try {
  const pending = await findPendingMigrations(connection.db, migrationsFolder);
  process.stdout.write(`Migrations to apply: ${pending.tags.join(', ') || 'none'}.\n`);
  const output = process.env['GITHUB_OUTPUT'];
  if (output) {
    await appendFile(output, `back-up-before=${migrationNeedingBackup(pending) ?? ''}\n`);
  }
} finally {
  await connection.close();
}

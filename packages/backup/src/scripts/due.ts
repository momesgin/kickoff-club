// Tells a workflow whether picks have closed since the newest copy of the database.
import { appendFile } from 'node:fs/promises';

import { connectNodePostgres, getLastDeadline, loadDbEnv } from '@kickoff/db';

import { createGoogleCloudStore } from '../adapters/google-cloud-storage.ts';
import { isDeadlineCopyDue, newestCopy } from '../copies.ts';
import { readSettings } from '../settings.ts';

const { BACKUP_BUCKET } = readSettings(['BACKUP_BUCKET']);
const connection = connectNodePostgres(loadDbEnv().DATABASE_URL, { maxConnections: 1 });
try {
  const lastDeadline = await getLastDeadline(connection.db);
  const newest = newestCopy(await createGoogleCloudStore(BACKUP_BUCKET).names());
  const due = isDeadlineCopyDue(lastDeadline, newest);
  process.stdout.write(due ? 'A copy is due.\n' : 'The newest copy has the last closed picks.\n');
  const output = process.env['GITHUB_OUTPUT'];
  // Only when true: with one job per competition, a later "false" must not hide it.
  if (due && output) await appendFile(output, 'due=true\n');
} finally {
  await connection.close();
}

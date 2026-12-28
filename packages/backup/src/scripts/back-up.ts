// Makes one encrypted copy of the production database. Run by the Back up database workflow. It
// imports no npm package, so nothing has to be installed next to the production secrets.
import { appendFile, mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { encryptWithAge } from '../adapters/age.ts';
import { createGoogleCloudStore } from '../adapters/google-cloud-storage.ts';
import { dumpDatabase, restoreDump } from '../adapters/postgres-docker.ts';
import { backUp } from '../back-up.ts';
import { isReason, REASONS } from '../copies.ts';
import { assertDirectConnection, assertPublicKey, readSettings } from '../settings.ts';

const reason = process.argv[2] ?? '';
if (!isReason(reason)) throw new Error(`Give a reason: ${REASONS.join(', ')}.`);

const settings = readSettings([
  'DATABASE_URL_UNPOOLED',
  'BACKUP_BUCKET',
  'BACKUP_PUBLIC_KEY',
  'POSTGRES_IMAGE',
]);
assertDirectConnection(settings.DATABASE_URL_UNPOOLED);
assertPublicKey(settings.BACKUP_PUBLIC_KEY);

const image = settings.POSTGRES_IMAGE;
const workFolder = await mkdtemp(join(tmpdir(), 'kickoff-backup-'));
try {
  const copy = await backUp(
    {
      dump: () => dumpDatabase({ url: settings.DATABASE_URL_UNPOOLED, workFolder, image }),
      restore: () => restoreDump({ workFolder, image }),
      encrypt: async (file) => {
        await encryptWithAge(file, `${file}.age`, settings.BACKUP_PUBLIC_KEY);
        return `${file}.age`;
      },
      store: createGoogleCloudStore(settings.BACKUP_BUCKET),
    },
    reason,
    new Date(),
  );
  const megabytes = ((await stat(copy.file)).size / 1_000_000).toFixed(2);
  const summary = `Saved ${copy.name} (${megabytes} MB). All ${String(copy.tables)} tables matched after a test restore.\n`;
  process.stdout.write(summary);
  const stepSummary = process.env['GITHUB_STEP_SUMMARY'];
  if (stepSummary) await appendFile(stepSummary, summary);
} finally {
  await rm(workFolder, { recursive: true, force: true });
}

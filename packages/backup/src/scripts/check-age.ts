// Fails when the newest copy of the database is too old. Run by the Check backups workflow.
import { createGoogleCloudStore } from '../adapters/google-cloud-storage.ts';
import { ageProblem, newestCopy } from '../copies.ts';
import { readSettings } from '../settings.ts';

const { BACKUP_BUCKET } = readSettings(['BACKUP_BUCKET']);
const newest = newestCopy(await createGoogleCloudStore(BACKUP_BUCKET).names());
const problem = ageProblem(newest, new Date());
if (problem !== undefined) {
  throw new Error(`${problem} Run the Back up database workflow by hand and see why it stopped.`);
}
process.stdout.write(`The newest copy is ${newest?.name ?? ''}.\n`);

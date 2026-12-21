import { parseArgs } from 'node:util';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { resetData } from '../queries/reset-data.ts';

/*
 * Starts the data fresh (#505): deletes every account except the ones kept, and every private
 * league. Competition leagues (EPL), fixtures, results and teams stay. It can't be undone.
 *
 *   pnpm --filter @kickoff/db db:reset --keep you@example.com          # only counts
 *   pnpm --filter @kickoff/db db:reset --keep you@example.com --yes    # deletes
 */

const { values } = parseArgs({
  options: {
    keep: { type: 'string', multiple: true },
    yes: { type: 'boolean', default: false },
  },
});
const keep = values.keep ?? [];
if (keep.length === 0) throw new Error('Usage: db:reset --keep <email> [--keep <email>] [--yes]');

const { DATABASE_URL } = loadDbEnv();
const host = new URL(DATABASE_URL).hostname;
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });
const say = (line: string) => process.stdout.write(`${line}\n`);

try {
  const result = await resetData(connection.db, { keepEmails: keep, dryRun: !values.yes });
  if (result.status === 'missing-keep') {
    throw new Error(
      `No account for ${result.emails.join(', ')}. Nothing was deleted. Check the --keep emails.`,
    );
  }
  const what = `${String(result.usersDeleted)} accounts and ${String(result.leaguesDeleted)} private leagues`;
  if (result.status === 'dry-run') {
    say(`Database: ${host}`);
    say(`This would delete ${what}, and keep ${String(keep.length)} accounts.`);
    say('Nothing was deleted. Run again with --yes to delete.');
  } else {
    say(`Database: ${host}`);
    say(`Deleted ${what}. Kept ${String(keep.length)} accounts.`);
  }
} finally {
  await connection.close();
}

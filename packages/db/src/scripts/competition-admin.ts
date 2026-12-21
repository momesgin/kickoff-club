import { parseArgs } from 'node:util';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { makeCompetitionAdmin } from '../queries/competition-admin.ts';

/*
 * Makes the app's owner the admin of every competition league that is still open, like EPL (#507):
 *
 *   pnpm --filter @kickoff/db db:competition-admin --email you@example.com
 *
 * The account must exist (sign in once first). Safe to run again. Run it again after a new
 * season's league is made.
 */

const { values } = parseArgs({ options: { email: { type: 'string' } } });
if (!values.email) throw new Error('Usage: db:competition-admin --email <email>');

const { DATABASE_URL } = loadDbEnv();
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });

try {
  const result = await makeCompetitionAdmin(connection.db, {
    email: values.email,
    now: new Date(),
  });
  if (result.status === 'no-user') {
    throw new Error('That email has no account. Sign in to the app once, then run this again.');
  }
  process.stdout.write(
    `Admin of ${String(result.leagues)} competition ${result.leagues === 1 ? 'league' : 'leagues'}` +
      ` (joined ${String(result.joined)} on this run).\n`,
  );
} finally {
  await connection.close();
}

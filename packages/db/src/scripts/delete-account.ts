import { parseArgs } from 'node:util';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { deleteAccountByEmail } from '../queries/users.ts';

/*
 * Deletes one account by email address (#642), the same as "Delete my account" in Profile. It
 * can't be undone.
 *
 *   pnpm --filter @kickoff/db db:delete-account --email sam@example.com          # only shows
 *   pnpm --filter @kickoff/db db:delete-account --email sam@example.com --yes    # deletes
 */

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    yes: { type: 'boolean', default: false },
  },
});
if (!values.email) throw new Error('Usage: db:delete-account --email <email> [--yes]');

const { DATABASE_URL } = loadDbEnv();
const host = new URL(DATABASE_URL).hostname;
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });
const say = (line: string) => process.stdout.write(`${line}\n`);

try {
  const result = await deleteAccountByEmail(connection.db, {
    email: values.email,
    dryRun: !values.yes,
  });
  say(`Database: ${host}`);
  if (result.status === 'not-found') {
    throw new Error(`No account for ${result.email}. Nothing was deleted. Check the address.`);
  }
  if (result.status === 'sole-admin') {
    throw new Error(
      `${result.account.email} is the only admin of ${result.soleAdminOf.join(', ')}, which has ` +
        'other players. Nothing was deleted. Someone else must become an admin there first.',
    );
  }

  const { email, name, leagues, matchesPicked } = result.account;
  say(`${result.status === 'deleted' ? 'Deleted' : 'This would delete'} the account ${email}:`);
  say(`  Name: ${name}`);
  say(`  Leagues they leave: ${leagues.length > 0 ? leagues.join(', ') : 'none'}`);
  say(`  Matches picked: ${String(matchesPicked)}`);
  if (result.status === 'dry-run') say('Nothing was deleted. Run again with --yes to delete.');
} finally {
  await connection.close();
}

import { parseArgs } from 'node:util';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { makeTestData } from '../queries/test-data.ts';
import { assertLocalDatabase } from './local-only.ts';

/*
 * Fills a local database with data to try the app with (#517):
 *
 *   pnpm --filter @kickoff/db db:test-data --admin you@example.com
 *
 * Fake players (`test-…@example.com`) in EPL, a score league with you as admin, four public
 * leagues of other fake players, picks in every locked round and every league's table.
 * `--home-away` also makes a Home/Away league with you as admin. Run the fixtures sync first. It
 * only runs against a database on this computer. Safe to run again: only what is missing is added.
 */

const { values } = parseArgs({
  options: {
    admin: { type: 'string' },
    'admin-name': { type: 'string', default: 'Me' },
    'home-away': { type: 'boolean', default: false },
    seed: { type: 'string', default: '1' },
  },
});
const seed = Number(values.seed);
if (!Number.isInteger(seed)) throw new Error('--seed must be a whole number.');

const { DATABASE_URL } = loadDbEnv();
const host = assertLocalDatabase(DATABASE_URL);

/** Counts and names only: no emails, since the output may end up in a log. */
const say = (line: string) => process.stdout.write(`${line}\n`);

const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });

try {
  const result = await makeTestData(connection.db, {
    competitionSlug: 'premier-league',
    admin: values.admin ? { name: values['admin-name'], email: values.admin } : undefined,
    seed,
    homeAway: values['home-away'],
    now: new Date(),
  });
  say(`Database: ${host}`);
  for (const league of result.leagues) {
    say(
      `${league.created ? 'Made' : 'Found'} "${league.name}" (invite code ${league.inviteCode}).`,
    );
  }
  if (result.roundsLocked > 0) {
    say(`Locked ${String(result.roundsLocked)} rounds whose deadline passed.`);
  }
  say(`Added ${String(result.playersAddedToCompetitionLeagues)} fake players to EPL.`);
  say(`Added ${String(result.picksAdded)} picks.`);
  if (values['home-away']) say(`Added Home or Away for ${String(result.tapsAdded)} of them.`);
  say(`Updated ${String(result.standingsChanged)} table rows.`);
} finally {
  await connection.close();
}

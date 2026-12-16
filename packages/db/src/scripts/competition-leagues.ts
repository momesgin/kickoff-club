import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { makeCompetitionLeagues } from '../queries/competition-leagues.ts';

/*
 * Makes the league that Kickoff Club runs for each competition's season, like EPL (#450):
 *
 *   pnpm --filter @kickoff/db db:competition-leagues
 *
 * Run it after the fixtures sync has loaded a new season. Safe to run again: a season that has
 * its league already is left as it is.
 */

const { DATABASE_URL } = loadDbEnv();
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });

try {
  const made = await makeCompetitionLeagues(connection.db, new Date());
  if (made.length === 0) {
    process.stdout.write('Every season already has its league. Nothing to make.\n');
  } else {
    for (const league of made) {
      process.stdout.write(`Made ${league.name} for ${league.seasonName}.\n`);
    }
  }
} finally {
  await connection.close();
}

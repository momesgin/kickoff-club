// Loads a made-up Premier League season into a local database, with no API key (#579):
//   pnpm --filter @kickoff/fixtures demo
// Then run db:competition-leagues and db:test-data as the README says.
import { assertLocalDatabase, connectNodePostgres, loadDbEnv } from '@kickoff/db';

import { createDemoProvider, DEMO_OPEN_ROUND } from '../adapters/demo/provider.ts';
import { COMPETITIONS } from '../competitions.ts';
import { syncCompetition } from '../sync.ts';

const competition = COMPETITIONS['PL'];
if (competition === undefined) throw new Error('No PL competition.');

const { DATABASE_URL } = loadDbEnv();
const host = assertLocalDatabase(DATABASE_URL);
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });

try {
  const result = await syncCompetition(
    createDemoProvider({ now: new Date() }),
    connection.db,
    competition,
  );
  process.stdout.write(
    `Database: ${host}\nDemo ${result.competition} ${result.season}: ${String(result.teams)} teams, ${String(result.rounds)} rounds, ${String(result.matchesAdded)} new matches. Matchweeks 1 to ${String(DEMO_OPEN_ROUND - 1)} are played; Matchweek ${String(DEMO_OPEN_ROUND)} is open for picks.\n`,
  );
} finally {
  await connection.close();
}

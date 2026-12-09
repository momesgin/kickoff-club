// Syncs one competition's fixtures into the database. Run by the scheduled GitHub Action:
//   pnpm --filter @kickoff/fixtures sync PL
import { appendFile } from 'node:fs/promises';

import { connectNodePostgres, loadDbEnv } from '@kickoff/db';

import { createFootballDataClient } from '../adapters/football-data/client.ts';
import { createFootballDataProvider } from '../adapters/football-data/provider.ts';
import { COMPETITIONS } from '../competitions.ts';
import { loadSyncEnv } from '../env.ts';
import { formatSyncSummary, syncCompetition } from '../sync.ts';

const code = process.argv[2] ?? '';
const competition = COMPETITIONS[code];
if (competition === undefined) {
  throw new Error(`Unknown competition "${code}". Known: ${Object.keys(COMPETITIONS).join(', ')}`);
}

const { FOOTBALL_DATA_API_KEY } = loadSyncEnv();
const { DATABASE_URL } = loadDbEnv();
const provider = createFootballDataProvider(
  createFootballDataClient({ apiKey: FOOTBALL_DATA_API_KEY }),
);
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });

try {
  const summary = formatSyncSummary(await syncCompetition(provider, connection.db, competition));
  process.stdout.write(summary);
  // On GitHub Actions, also show it on the run's summary page.
  const stepSummary = process.env['GITHUB_STEP_SUMMARY'];
  if (stepSummary) await appendFile(stepSummary, summary);
} finally {
  await connection.close();
}

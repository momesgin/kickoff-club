// Brings the scores of a competition's matches that are on right now up to date. Run every few
// minutes by the scheduled GitHub Action. The pool connects lazily, so a run with no match on
// never opens a database connection:
//   pnpm --filter @kickoff/fixtures live PL
import { appendFile } from 'node:fs/promises';

import { connectNodePostgres, loadDbEnv } from '@kickoff/db';

import { createFootballDataClient } from '../adapters/football-data/client.ts';
import { createFootballDataProvider } from '../adapters/football-data/provider.ts';
import { COMPETITIONS } from '../competitions.ts';
import { loadSyncEnv } from '../env.ts';
import { formatLiveSummary, syncLiveScores } from '../sync.ts';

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
  const result = await syncLiveScores(provider, connection.db, competition, new Date());
  const summary = formatLiveSummary(result);
  process.stdout.write(summary);
  // Only write the run page when something happened, so quiet runs stay quiet.
  const stepSummary = process.env['GITHUB_STEP_SUMMARY'];
  if (stepSummary && result.changes.length > 0) await appendFile(stepSummary, summary);
  // Tells the workflow whether to run the reveal job: only while matches are on, when the
  // database is awake anyway.
  const output = process.env['GITHUB_OUTPUT'];
  if (output) await appendFile(output, `on=${String(result.matchesOn > 0)}\n`);
} finally {
  await connection.close();
}

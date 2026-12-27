// Brings the scores of a competition's matches that are on right now up to date. Run every few
// minutes by the scheduled GitHub Action. The pool connects lazily, so a run with no match on
// never opens a database connection:
//   pnpm --filter @kickoff/fixtures live PL
import { appendFile } from 'node:fs/promises';

import { connectNodePostgres, loadDbEnv } from '@kickoff/db';

import { createBigBallsSource } from '../adapters/bigballs/source.ts';
import { createFootballDataClient } from '../adapters/football-data/client.ts';
import { createFootballDataProvider } from '../adapters/football-data/provider.ts';
import { COMPETITIONS } from '../competitions.ts';
import { loadSyncEnv } from '../env.ts';
import { withLiveScores } from '../live-overlay.ts';
import { formatLiveSummary, syncLiveScores } from '../sync.ts';

const code = process.argv[2] ?? '';
const competition = COMPETITIONS[code];
if (competition === undefined) {
  throw new Error(`Unknown competition "${code}". Known: ${Object.keys(COMPETITIONS).join(', ')}`);
}

const { FOOTBALL_DATA_API_KEY, BIGBALLS_API_KEY } = loadSyncEnv();
const { DATABASE_URL } = loadDbEnv();
const footballData = createFootballDataProvider(
  createFootballDataClient({ apiKey: FOOTBALL_DATA_API_KEY }),
);
// With a Big Balls key, live scores come from Big Balls, and football-data.org is the backup.
const provider = BIGBALLS_API_KEY
  ? withLiveScores(footballData, createBigBallsSource({ apiKey: BIGBALLS_API_KEY }), {
      onError: (error) => {
        console.warn('Big Balls failed, using football-data.org:', describe(error));
      },
    })
  : footballData;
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

function describe(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

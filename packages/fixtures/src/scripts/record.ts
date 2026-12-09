// Refreshes the recorded API responses the tests use, from the live API:
//   FOOTBALL_DATA_API_KEY=... pnpm --filter @kickoff/fixtures record
// Responses are trimmed to a few teams and matches so the files stay small and readable.
import { writeFile } from 'node:fs/promises';

import { createFootballDataClient } from '../adapters/football-data/client.ts';
import { loadSyncEnv } from '../env.ts';

const KEEP_TEAMS = new Set(['ARS', 'CHE', 'LIV', 'MUN', 'COV', 'HUL']);
const KEEP_MATCHES = 6;

const client = createFootballDataClient({ apiKey: loadSyncEnv().FOOTBALL_DATA_API_KEY });
const folder = new URL('../adapters/football-data/recordings/', import.meta.url);
const save = (name: string, body: unknown) =>
  writeFile(new URL(name, folder), `${JSON.stringify(body, null, 2)}\n`);

type Body = Record<string, unknown>;

const competition = (await client.get('/competitions/PL')) as Body;
// The season list is long and unused.
await save('competition.json', { ...competition, seasons: [] });

const teams = (await client.get('/competitions/PL/teams')) as Body & { teams: { tla: string }[] };
const kept = teams.teams.filter((t) => KEEP_TEAMS.has(t.tla));
await save('teams.json', { ...teams, count: kept.length, teams: kept });

const matches = (await client.get('/competitions/PL/matches')) as Body & {
  matches: { homeTeam: { tla: string }; awayTeam: { tla: string } }[];
};
const keptMatches = matches.matches
  .filter((m) => KEEP_TEAMS.has(m.homeTeam.tla) && KEEP_TEAMS.has(m.awayTeam.tla))
  .slice(0, KEEP_MATCHES);
await save('matches.json', { ...matches, matches: keptMatches });

process.stdout.write('Recordings saved. Check the diff, then update the tests if needed.\n');

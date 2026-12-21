import { readFile } from 'node:fs/promises';

import { z } from 'zod';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { seedLeague } from '../queries/seed-league.ts';

/*
 * Creates a Home/Away league that moves to the app partway through a season, with everyone's
 * points so far (#505), from a file kept OUT of the repo:
 *
 *   pnpm --filter @kickoff/db db:seed-league seed/league.json
 *
 * `seed/*.json` is git-ignored except the examples, because the file holds people's names and an
 * email. The admin must have signed in once. Safe to run again: an existing league is left alone.
 */

const points = z.int().nonnegative();
const seedFile = z.object({
  competition: z.string().default('premier-league'),
  name: z.string().trim().min(1).max(40),
  admin: z.object({ email: z.email(), startingPoints: points }),
  players: z.array(z.object({ name: z.string().trim().min(1).max(30), startingPoints: points })),
});

const path = process.argv[2];
if (!path) throw new Error('Usage: db:seed-league <path to league.json>');
const parsed = seedFile.safeParse(JSON.parse(await readFile(path, 'utf8')));
if (!parsed.success) throw new Error(`Invalid seed file:\n${z.prettifyError(parsed.error)}`);
const file = parsed.data;

const { DATABASE_URL } = loadDbEnv();
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });

const messages = {
  exists: `League "${file.name}" exists already. Nothing was changed.`,
  'no-admin': 'The admin email has no account. Sign in to the app once, then run this again.',
  'season-closed': `No open season with a round left for "${file.competition}".`,
  'name-taken': `"${file.name}" is a competition's name. Pick another name.`,
} as const;

try {
  const result = await seedLeague(connection.db, {
    competitionSlug: file.competition,
    name: file.name,
    adminEmail: file.admin.email,
    adminStartingPoints: file.admin.startingPoints,
    players: file.players,
    now: new Date(),
  });
  if (result.status !== 'created') throw new Error(messages[result.status]);
  // Counts only: the terminal output may end up in a log.
  process.stdout.write(
    [
      `Created league "${file.name}" (Home/Away, draw counts as Away).`,
      `Players waiting to join: ${String(result.placeholders)}.`,
      `Counts from round ${String(result.firstRound ?? 1)}. Starting points can change in the app until it locks.`,
      '',
    ].join('\n'),
  );
} finally {
  await connection.close();
}

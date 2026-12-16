import { readFile } from 'node:fs/promises';

import { z } from 'zod';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { seedPool } from '../queries/seed-pool.ts';

/*
 * Seeds a real pool from a member list kept OUT of the repo (#30):
 *
 *   pnpm --filter @kickoff/db db:seed-pool seed/pool.json
 *
 * `seed/*.json` is git-ignored except the example, because the list holds people's emails.
 * Safe to run again after adding a player to the file.
 */

const person = z.object({
  name: z.string().trim().min(1).max(30),
  email: z.email(),
});

const seedFile = z.object({
  competition: z.string().default('premier-league'),
  pool: z.object({
    name: z.string().trim().min(1).max(40),
    description: z.string().optional(),
    prize: z.string().optional(),
  }),
  rules: z
    .object({
      pickStyle: z.enum(['home_away', 'home_draw_away']).default('home_away'),
      pointsPerCorrectPick: z.int().positive().default(1),
      missedPickPoints: z.int().nonnegative().default(0),
    })
    .default({ pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 }),
  admin: person,
  players: z.array(person),
});

const path = process.argv[2];
if (!path) throw new Error('Usage: db:seed-pool <path to pool.json>');
const parsed = seedFile.safeParse(JSON.parse(await readFile(path, 'utf8')));
if (!parsed.success) throw new Error(`Invalid seed file:\n${z.prettifyError(parsed.error)}`);
const file = parsed.data;

const { DATABASE_URL } = loadDbEnv();
const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });

try {
  const result = await seedPool(connection.db, {
    competitionSlug: file.competition,
    poolName: file.pool.name,
    description: file.pool.description,
    prizeNote: file.pool.prize,
    rules: file.rules,
    admin: file.admin,
    players: file.players,
    now: new Date(),
  });
  // Counts only: the terminal output may end up in a log.
  process.stdout.write(
    [
      result.poolCreated
        ? `Created league "${file.pool.name}".`
        : `League "${file.pool.name}" exists.`,
      `New accounts: ${String(result.usersCreated.length)}.`,
      `Joined the league on this run: ${String(result.membersAdded.length)}.`,
      'Everyone can now sign in with their email address.',
      '',
    ].join('\n'),
  );
} finally {
  await connection.close();
}

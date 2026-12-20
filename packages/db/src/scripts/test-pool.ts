import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { computeStandings } from '@kickoff/core';

import { connectNodePostgres } from '../adapters/node-postgres.ts';
import { loadDbEnv } from '../env.ts';
import { lockDueRounds } from '../queries/reveal.ts';
import { seedPool } from '../queries/seed-pool.ts';
import { loadPoolScoring, saveStandings } from '../queries/standings.ts';
import { fillTestPicks, loadTestPoolPicks } from '../queries/test-pool.ts';
import { testPoolCsvFiles } from './test-pool-csv.ts';

/*
 * A test pool for local development (#349): fake players with random picks in every played week
 * of the latest synced Premier League season, and its standings.
 *
 *   pnpm --filter @kickoff/db db:test-pool --admin you@example.com --csv ../../csv-test
 *
 * Players get `test-…@example.com` addresses. Locally, with no RESEND_API_KEY, their sign-in
 * codes print in the `pnpm dev` terminal. Safe to run again: nothing that exists is changed.
 */

const NAMES = ['Ali', 'Kam', 'Sara', 'Jo', 'Priya', 'Tom', 'Lena', 'Ravi', 'Nina', 'Omar', 'Bea'];

const { values } = parseArgs({
  options: {
    name: { type: 'string', default: 'Test league' },
    admin: { type: 'string' },
    'admin-name': { type: 'string', default: 'Me' },
    players: { type: 'string', default: '8' },
    seed: { type: 'string', default: '1' },
    'home-away': { type: 'boolean', default: false },
    csv: { type: 'string' },
  },
});

const count = Number(values.players);
if (!Number.isInteger(count) || count < 1 || count > NAMES.length) {
  throw new Error(`--players must be a whole number from 1 to ${String(NAMES.length)}.`);
}
const seed = Number(values.seed);
if (!Number.isInteger(seed)) throw new Error('--seed must be a whole number.');

const { DATABASE_URL } = loadDbEnv();
const host = new URL(DATABASE_URL).hostname;
if (!['localhost', '127.0.0.1', '[::1]', '::1'].includes(host)) {
  throw new Error(
    `This makes fake test data, so it only runs against a database on this computer, not ${host}.`,
  );
}

/** Counts and names only: no emails, since the output may end up in a log. */
const say = (line: string) => process.stdout.write(`${line}\n`);

const connection = connectNodePostgres(DATABASE_URL, { maxConnections: 1 });
const now = new Date();

try {
  const locked = await lockDueRounds(connection.db, now);
  const pool = await seedPool(connection.db, {
    competitionSlug: 'premier-league',
    poolName: values.name,
    description: 'Fake players and random picks for local testing.',
    rules: {
      pickStyle: values['home-away'] ? 'home_away' : 'score',
      pointsPerCorrectPick: 1,
      missedPickPoints: 0,
    },
    admin: values.admin
      ? { name: values['admin-name'], email: values.admin }
      : { name: 'Sam', email: 'test-sam@example.com' },
    players: NAMES.slice(0, count).map((name) => ({
      name,
      email: `test-${name.toLowerCase()}@example.com`,
    })),
    now,
  });
  const picked = await fillTestPicks(connection.db, { poolId: pool.poolId, seed });
  const scoring = await loadPoolScoring(connection.db, pool.poolId);
  const changed =
    scoring === null
      ? 0
      : await saveStandings(connection.db, pool.poolId, computeStandings(scoring));

  say(`${pool.poolCreated ? 'Made' : 'Found'} "${values.name}" (invite code ${pool.inviteCode}).`);
  if (locked.length > 0) say(`Locked ${String(locked.length)} rounds whose deadline passed.`);
  say(`Added ${String(pool.membersAdded.length)} players and ${String(picked)} picks.`);
  say(`Updated ${String(changed)} standings rows.`);

  if (values.csv) {
    const files = testPoolCsvFiles(await loadTestPoolPicks(connection.db, pool.poolId));
    if (files.length === 0) {
      say('No played weeks yet, so no CSV files. Run the fixtures sync first.');
    } else {
      await mkdir(join(values.csv, 'expected'), { recursive: true });
      for (const file of files) {
        await writeFile(join(values.csv, `${file.name}.csv`), file.csv);
        await writeFile(
          join(values.csv, 'expected', `${file.name}.json`),
          `${JSON.stringify(file.expected, null, 2)}\n`,
        );
      }
      say(
        `Wrote ${String(files.length)} CSV files and their expected answers to ${values.csv}. ` +
          'Import them into another league, since this one already has these picks.',
      );
    }
  }
} finally {
  await connection.close();
}

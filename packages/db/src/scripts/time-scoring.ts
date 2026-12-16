import { parseArgs } from 'node:util';

import { computeStandings } from '@kickoff/core';
import { sql } from 'drizzle-orm';

import {
  clearRescore,
  listPoolsToRescore,
  loadPoolScoring,
  saveStandings,
} from '../queries/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';

/*
 * Times scoring for one big pool (#442): a full season with every match picked by every player,
 * in a throwaway in-memory database. Touches no real database.
 *
 *   pnpm --filter @kickoff/db time:scoring --players 10000
 */

const { values } = parseArgs({
  options: {
    players: { type: 'string', default: '10000' },
    rounds: { type: 'string', default: '38' },
    matches: { type: 'string', default: '10' },
  },
});

const count = (name: keyof typeof values) => {
  const n = Number(values[name]);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${name} must be a whole number above 0.`);
  return n;
};
const players = count('players');
const roundCount = count('rounds');
const perRound = count('matches');

const say = (line: string) => process.stdout.write(`${line}\n`);

const timed = async <T>(label: string, work: () => Promise<T>) => {
  const started = performance.now();
  const result = await work();
  say(`${label}: ${((performance.now() - started) / 1000).toFixed(2)} s`);
  return result;
};

const connection = await createTestDatabase();
const { db } = connection;

/** The scoring step of the reveal job: each marked pool, from its earliest changed round. */
const runJob = async () => {
  let changed = 0;
  for (const { poolId, fromRound, version } of await listPoolsToRescore(db)) {
    const input = await loadPoolScoring(db, poolId, fromRound);
    if (input !== null) {
      changed += await saveStandings(db, poolId, computeStandings(input), input.fromRound);
    }
    await clearRescore(db, poolId, version);
  }
  return changed;
};

try {
  const make = fixtures(db);
  const first = await make.round(1);
  const owner = await make.user();
  const pool = await make.pool(first.seasonId, owner.id);
  const home = await make.team();
  const away = await make.team();

  await timed(`Fill: ${String(players)} players, ${String(roundCount)} rounds`, async () => {
    await db.execute(
      sql`update pool_rules set pick_style = 'home_draw_away' where pool_id = ${pool.id}`,
    );
    await db.execute(sql`
      insert into rounds (season_id, number)
      select ${first.seasonId}, n from generate_series(2, ${roundCount}) n`);
    await db.execute(sql`
      insert into matches (round_id, home_team_id, away_team_id, kickoff_at, status)
      select r.id, ${home.id}, ${away.id}, timestamptz '2026-08-15 14:00Z' + (r.number * 7 || ' days')::interval, 'finished'
      from rounds r, generate_series(1, ${perRound})
      where r.season_id = ${first.seasonId}`);
    await db.execute(sql`
      insert into results (match_id, home_score, away_score)
      select m.id, (row_number() over (order by m.id)) % 3, (row_number() over (order by m.id)) % 2
      from matches m join rounds r on r.id = m.round_id
      where r.season_id = ${first.seasonId}`);
    await db.execute(sql`
      insert into users (name, email)
      select 'Player ' || n, 'time-scoring-' || n || '@example.com'
      from generate_series(1, ${players}) n`);
    await db.execute(sql`
      insert into memberships (pool_id, user_id, status)
      select ${pool.id}, id, 'active' from users where email like 'time-scoring-%'`);
    await db.execute(sql`
      insert into picks (membership_id, match_id, ciphertext, drand_round, side, revealed_at)
      select ms.id, m.id, 'c', 1,
        (array['home', 'draw', 'away']::match_side[])[1 + abs(hashtext(ms.id::text || m.id::text)) % 3],
        now()
      from memberships ms, matches m join rounds r on r.id = m.round_id
      where ms.pool_id = ${pool.id} and r.season_id = ${first.seasonId}`);
    await db.execute(sql`
      update rounds set locked_at = timestamptz '2026-08-15 14:00Z' + (number * 7 || ' days')::interval
      where season_id = ${first.seasonId}`);
  });

  const rows = await timed('First run, empty table', runJob);
  say(`  rows written: ${String(rows)}`);

  await timed('Run with nothing changed', runJob);

  await db.execute(sql`
    update results set home_score = away_score, away_score = home_score + 1
    where match_id = (
      select m.id from matches m join rounds r on r.id = m.round_id
      where r.season_id = ${first.seasonId} and r.number = ${roundCount}
      order by m.id limit 1)`);
  const lastRound = await timed('Run after a score change in the last round', runJob);
  say(`  rows written: ${String(lastRound)}`);

  await db.execute(sql`
    update results set home_score = away_score, away_score = home_score + 1
    where match_id = (
      select m.id from matches m join rounds r on r.id = m.round_id
      where r.season_id = ${first.seasonId} and r.number = 1
      order by m.id limit 1)`);
  const firstRound = await timed('Run after a score change in round 1', runJob);
  say(`  rows written: ${String(firstRound)}`);

  // Should write nothing: the partial runs above left the table as a full rescore makes it.
  const full = await timed('Full rescore with the table saved', async () => {
    const input = await loadPoolScoring(db, pool.id);
    return input === null ? 0 : saveStandings(db, pool.id, computeStandings(input));
  });
  say(`  rows written: ${String(full)}`);
} finally {
  await connection.close();
}

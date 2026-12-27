import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { matches } from '../schema/matches.ts';
import { poolRules } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  claimSeasonEndEmail,
  isPoolSeasonFinished,
  isSeasonFinished,
  listSeasonEndPools,
  loadPoolRecap,
  releaseSeasonEndEmail,
} from './season-end.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2027-05-25T12:00:00Z');
const lastMatchDay = new Date('2027-05-23T15:00:00Z');

describe('season end', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A two-round season whose last match was played on `lastMatchDay`, with a scored pool. */
  const setup = async () => {
    const first = await make.round(1);
    const [second] = await connection.db
      .insert(rounds)
      .values({ seasonId: first.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('No second round');
    const early = new Date('2027-05-16T15:00:00Z');
    await connection.db.update(rounds).set({ lockedAt: early }).where(eq(rounds.id, first.id));
    await connection.db
      .update(rounds)
      .set({ lockedAt: lastMatchDay })
      .where(eq(rounds.id, second.id));
    await make.match({ roundId: first.id, kickoffAt: early, status: 'finished' });
    const last = await make.match({
      roundId: second.id,
      kickoffAt: lastMatchDay,
      status: 'finished',
    });

    const [mo, sara, quiet] = [
      await make.user('Mo'),
      await make.user('Sara'),
      await make.user('Quiet'),
    ];
    await connection.db.update(users).set({ weeklyRecap: false }).where(eq(users.id, quiet.id));
    const pool = await make.pool(first.seasonId, mo.id);
    const rows = {
      mo: await make.membership({ poolId: pool.id, userId: mo.id, role: 'admin' }),
      sara: await make.membership({ poolId: pool.id, userId: sara.id }),
      quiet: await make.membership({ poolId: pool.id, userId: quiet.id }),
      gone: await make.membership({
        poolId: pool.id,
        userId: (await make.user('Gone')).id,
        status: 'left',
      }),
      imported: await make.membership({ poolId: pool.id, placeholderName: 'Ali F' }),
    };
    const standing = (roundId: string, membershipId: string, rank: number, total: number) => ({
      poolId: pool.id,
      roundId,
      membershipId,
      roundPoints: 1,
      correct: 1,
      exact: 1,
      wrong: 0,
      missed: 0,
      totalPoints: total,
      rank,
    });
    await connection.db
      .insert(roundStandings)
      .values([
        standing(first.id, rows.mo.id, 1, 1),
        standing(first.id, rows.sara.id, 1, 1),
        standing(second.id, rows.mo.id, 2, 1),
        standing(second.id, rows.sara.id, 1, 2),
        standing(second.id, rows.imported.id, 3, 0),
      ]);
    return { seasonId: first.seasonId, first, second, last, pool, rows };
  };

  const poolOf = async (poolId: string) =>
    (await listSeasonEndPools(connection.db, now)).find((pool) => pool.poolId === poolId);

  it('finds a pool whose season just ended, with its recap and the players owed an email', async () => {
    const { seasonId, pool, rows } = await setup();

    expect(await isSeasonFinished(connection.db, seasonId)).toBe(true);
    expect(await isPoolSeasonFinished(connection.db, pool.id)).toBe(true);
    const found = await poolOf(pool.id);
    expect(found).toMatchObject({
      poolName: pool.name,
      seasonName: '2026/27',
      roundLabel: 'Matchweek',
    });
    expect(found?.recap.leaders).toEqual({ names: ['Sara'], points: 2 });
    expect(found?.recap.tableSize).toBe(3);
    expect(found?.recap.standings.get(rows.mo.id)).toMatchObject({ rank: 2, rounds: 2 });
    // Not the player who had turned recaps off (#600), the one who left, or the imported name.
    expect(found?.players.map((player) => player.membershipId).sort()).toEqual(
      [rows.mo.id, rows.sara.id].sort(),
    );
  });

  it('counts exact scores only in a league that reads scores', async () => {
    const { pool, rows } = await setup();

    expect((await loadPoolRecap(connection.db, pool.id)).standings.get(rows.mo.id)?.exact).toBe(
      null,
    );
    await connection.db
      .update(poolRules)
      .set({ pickStyle: 'score' })
      .where(eq(poolRules.poolId, pool.id));
    expect((await loadPoolRecap(connection.db, pool.id)).standings.get(rows.mo.id)?.exact).toBe(2);
  });

  it('waits while a match is still to be played', async () => {
    const { seasonId, second, pool } = await setup();
    await make.match({
      roundId: second.id,
      kickoffAt: new Date('2027-05-30T15:00:00Z'),
      status: 'postponed',
    });

    expect(await isSeasonFinished(connection.db, seasonId)).toBe(false);
    expect(await poolOf(pool.id)).toBeUndefined();
  });

  it('waits until the pool’s table includes the last round', async () => {
    const { second, pool } = await setup();
    await connection.db.delete(roundStandings).where(eq(roundStandings.roundId, second.id));

    expect(await poolOf(pool.id)).toBeUndefined();
  });

  it('leaves out a season that ended more than a week ago', async () => {
    const { last, pool } = await setup();
    await connection.db
      .update(matches)
      .set({ kickoffAt: new Date('2027-05-10T15:00:00Z') })
      .where(eq(matches.id, last.id));

    expect(await poolOf(pool.id)).toBeUndefined();
  });

  it('claims each player’s email once, and gives a failed one back', async () => {
    const { pool, rows } = await setup();

    expect(await claimSeasonEndEmail(connection.db, { membershipId: rows.mo.id, now })).toBe(true);
    expect(await claimSeasonEndEmail(connection.db, { membershipId: rows.mo.id, now })).toBe(false);
    expect((await poolOf(pool.id))?.players.map((player) => player.membershipId)).toEqual([
      rows.sara.id,
    ]);

    await releaseSeasonEndEmail(connection.db, { membershipId: rows.mo.id });
    expect(await claimSeasonEndEmail(connection.db, { membershipId: rows.mo.id, now })).toBe(true);
  });

  it('leaves out a pool once every player has had the email', async () => {
    const { pool, rows } = await setup();
    for (const row of [rows.mo, rows.sara]) {
      await claimSeasonEndEmail(connection.db, { membershipId: row.id, now });
    }

    expect(await poolOf(pool.id)).toBeUndefined();
  });
});

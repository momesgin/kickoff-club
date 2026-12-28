// @vitest-environment node
import { clearRescore, readRescoreVersion, saveStandings } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { loadRecap } from './load.ts';

import type { DatabaseConnection } from '@kickoff/db';

const now = new Date('2026-08-31T12:00:00Z');

describe('loadRecap', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /**
   * Two finished rounds, a third that is still open, and two players: Jo overtakes Sara in the
   * second. `scored: false` leaves the league marked as changed since its table was made.
   */
  const setUp = async ({ scored = true } = {}) => {
    const { db } = connection;
    const first = await make.round(1);
    const second = await make.nextRound(first.seasonId, 2);
    const third = await make.nextRound(first.seasonId, 3);
    const sara = await make.user('Sara');
    const jo = await make.user('Jo');
    const { id: poolId, name: poolName } = await make.pool(first.seasonId, sara.id, 'score');
    const saraIn = await make.membership({ poolId, userId: sara.id });
    const joIn = await make.membership({ poolId, userId: jo.id });
    const status = 'finished';
    await make.match({ roundId: first.id, kickoffAt: new Date('2026-08-22T14:00:00Z'), status });
    await make.match({ roundId: second.id, kickoffAt: new Date('2026-08-29T14:00:00Z'), status });
    await make.match({ roundId: third.id, kickoffAt: new Date('2026-09-12T14:00:00Z') });
    const exact = { roundPoints: 3, exact: 1, correct: 1, wrong: 0, missed: 0 };
    const right = { roundPoints: 1, exact: 0, correct: 1, wrong: 0, missed: 0 };
    const wrong = { roundPoints: 0, exact: 0, correct: 0, wrong: 1, missed: 0 };
    const [inFirst, inSecond] = [{ roundId: first.id }, { roundId: second.id }];
    const [ofSara, ofJo] = [{ membershipId: saraIn.id }, { membershipId: joIn.id }];
    await saveStandings(db, poolId, [
      { ...inFirst, ...ofSara, ...exact, totalPoints: 3, rank: 1 },
      { ...inFirst, ...ofJo, ...right, totalPoints: 1, rank: 2 },
      { ...inSecond, ...ofSara, ...wrong, totalPoints: 3, rank: 2 },
      { ...inSecond, ...ofJo, ...exact, totalPoints: 4, rank: 1 },
    ]);
    const version = await readRescoreVersion(db, poolId);
    if (scored && version !== null) await clearRescore(db, poolId, version);
    return {
      poolId,
      poolName,
      poolKind: 'private',
      seasonId: first.seasonId,
      roundLabel: 'Matchweek',
      pickStyle: 'score',
    } as const;
  };

  it('has the finished matchweek’s winner, points, totals and places moved', async () => {
    const pool = await setUp();

    expect(await loadRecap(connection.db, pool, now)).toEqual({
      league: 'Friday Five-a-side',
      round: 'Matchweek 2',
      winnerLabel: 'Round winner',
      winners: ['Jo'],
      points: '3 points',
      detail: '1 exact score',
      rows: [
        { place: '1', change: 1, name: 'Jo', roundPoints: '+3', total: '4', winner: true },
        { place: '2', change: -1, name: 'Sara', roundPoints: '0', total: '3', winner: false },
      ],
    });
  });

  it('goes away when the next matchweek locks', async () => {
    const pool = await setUp();

    expect(await loadRecap(connection.db, pool, new Date('2026-09-12T14:00:00Z'))).toBeUndefined();
  });

  it('is never there in a competition league', async () => {
    const pool = await setUp();

    expect(
      await loadRecap(connection.db, { ...pool, poolKind: 'competition' }, now),
    ).toBeUndefined();
  });

  it('waits while the table is out of date', async () => {
    const pool = await setUp({ scored: false });

    expect(await loadRecap(connection.db, pool, now)).toBeUndefined();
  });
});

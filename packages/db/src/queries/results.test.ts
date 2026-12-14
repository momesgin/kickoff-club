import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { picks } from '../schema/picks.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  listImportedRounds,
  listPoolStandings,
  listRoundPickSplits,
  listRoundPicks,
  listSeasonRounds,
} from './results.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);
const revealedAt = at('2026-08-22T14:00:00Z');

describe('results queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A pool with Ana, Ben (left the pool) and an imported player; one round of two matches. */
  const setUp = async () => {
    const round = await make.round(1);
    const ana = await make.user('Ana');
    const pool = await make.pool(round.seasonId, ana.id);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id });
    const benIn = await make.membership({
      poolId: pool.id,
      userId: (await make.user('Ben')).id,
      status: 'left',
    });
    const caiIn = await make.membership({ poolId: pool.id, placeholderName: 'Cai' });
    const early = await make.match({
      roundId: round.id,
      kickoffAt: at('2026-08-22T14:00:00Z'),
      status: 'finished',
    });
    const late = await make.match({ roundId: round.id, kickoffAt: at('2026-08-23T16:30:00Z') });
    return { round, pool, anaIn, benIn, caiIn, early, late };
  };

  it('lists a season’s rounds in order with their matches', async () => {
    const { round, early, late } = await setUp();
    const [second] = await connection.db
      .insert(rounds)
      .values({ seasonId: round.seasonId, number: 2, lockedAt: at('2026-08-29T14:00:00Z') })
      .returning();
    if (!second) throw new Error('inserted');
    await make.match({ roundId: second.id, kickoffAt: at('2026-08-29T14:00:00Z') });
    // A round without matches has nothing to show.
    await connection.db.insert(rounds).values({ seasonId: round.seasonId, number: 3 });

    const list = await listSeasonRounds(connection.db, round.seasonId);

    expect(list).toEqual([
      {
        id: round.id,
        number: 1,
        lockedAt: null,
        matches: [
          { kickoffAt: early.kickoffAt, status: 'finished' },
          { kickoffAt: late.kickoffAt, status: 'scheduled' },
        ],
      },
      {
        id: second.id,
        number: 2,
        lockedAt: at('2026-08-29T14:00:00Z'),
        matches: [{ kickoffAt: at('2026-08-29T14:00:00Z'), status: 'scheduled' }],
      },
    ]);
  });

  it('counts revealed picks of active players only', async () => {
    const { round, pool, anaIn, benIn, caiIn, early, late } = await setUp();
    await connection.db.insert(picks).values([
      { membershipId: anaIn.id, matchId: early.id, side: 'home', revealedAt },
      { membershipId: caiIn.id, matchId: early.id, side: 'home', revealedAt },
      { membershipId: benIn.id, matchId: early.id, side: 'away', revealedAt },
      { membershipId: anaIn.id, matchId: late.id, side: 'away', revealedAt },
      // Still sealed: never counted.
      { membershipId: caiIn.id, matchId: late.id, ciphertext: 'sealed', drandRound: 1 },
    ]);

    const splits = await listRoundPickSplits(connection.db, pool.id, round.id);

    expect(splits).toHaveLength(2);
    expect(splits).toEqual(
      expect.arrayContaining([
        { matchId: early.id, side: 'home', players: 2 },
        { matchId: late.id, side: 'away', players: 1 },
      ]),
    );
  });

  it('lists each active player’s revealed picks', async () => {
    const { round, pool, anaIn, benIn, caiIn, early, late } = await setUp();
    await connection.db.insert(picks).values([
      { membershipId: anaIn.id, matchId: early.id, side: 'home', revealedAt },
      { membershipId: benIn.id, matchId: early.id, side: 'away', revealedAt },
      { membershipId: caiIn.id, matchId: late.id, ciphertext: 'sealed', drandRound: 1 },
    ]);

    expect(await listRoundPicks(connection.db, pool.id, round.id)).toEqual([
      { membershipId: anaIn.id, matchId: early.id, side: 'home' },
    ]);
  });

  it('lists the rounds that hold imported picks, in that pool only (#45)', async () => {
    const { round, pool, anaIn, caiIn, early } = await setUp();
    const [second] = await connection.db
      .insert(rounds)
      .values({ seasonId: round.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('inserted');
    const later = await make.match({ roundId: second.id, kickoffAt: at('2026-08-29T14:00:00Z') });
    await connection.db.insert(picks).values([
      { membershipId: caiIn.id, matchId: early.id, side: 'home', source: 'import', revealedAt },
      { membershipId: anaIn.id, matchId: later.id, side: 'home', revealedAt },
    ]);
    const other = await make.pool(round.seasonId, (await make.user()).id);

    expect(await listImportedRounds(connection.db, pool.id)).toEqual([round.id]);
    expect(await listImportedRounds(connection.db, other.id)).toEqual([]);
  });

  it('lists the pool’s table rows with names, imported players included', async () => {
    const { round, pool, anaIn, benIn, caiIn } = await setUp();
    const row = { poolId: pool.id, roundId: round.id, wrong: 0, missed: 0 };
    await connection.db.insert(roundStandings).values([
      { ...row, membershipId: caiIn.id, roundPoints: 1, correct: 1, totalPoints: 1, rank: 2 },
      { ...row, membershipId: anaIn.id, roundPoints: 2, correct: 2, totalPoints: 2, rank: 1 },
      { ...row, membershipId: benIn.id, roundPoints: 2, correct: 2, totalPoints: 2, rank: 1 },
    ]);

    const table = await listPoolStandings(connection.db, pool.id);

    expect(table).toEqual([
      expect.objectContaining({
        roundId: round.id,
        membershipId: anaIn.id,
        name: 'Ana',
        roundPoints: 2,
        rank: 1,
      }),
      expect.objectContaining({
        membershipId: caiIn.id,
        userId: null,
        name: null,
        placeholderName: 'Cai',
        rank: 2,
      }),
    ]);
  });
});

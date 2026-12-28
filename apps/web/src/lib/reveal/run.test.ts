// @vitest-environment node
import { encodePick, roundAt, roundTime, TooEarlyError } from '@kickoff/core';
import { saveSealedPicks, schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { revealAndScore } from './run.ts';

import type { DrandChain, PickStyle, Tap, Timelock } from '@kickoff/core';
import type { DatabaseConnection } from '@kickoff/db';

const chain: DrandChain = {
  hash: 'f'.repeat(64),
  publicKey: '',
  genesisTime: 1_700_000_000,
  period: 3,
  schemeId: 'bls-unchained-g1-rfc9380',
};

const kickoff = new Date('2026-12-12T12:30:00Z');
const deadlineRound = roundAt(chain, kickoff);
const afterKickoff = new Date(roundTime(chain, deadlineRound).getTime() + 60_000);

/**
 * A stand-in for timelock encryption: the "ciphertext" names its round and carries the bytes in
 * base64. It refuses to open before the round, like the real one, and `drandDown` makes it fail
 * the way an unreachable drand would. The real one is tested in @kickoff/core.
 */
const fakeTimelock = (now: () => Date, drandDown = false): Timelock => ({
  seal: (round, plaintext) =>
    Promise.resolve(`${String(round)}|${Buffer.from(plaintext).toString('base64')}`),
  open: (ciphertext) => {
    const [round = '0', body = ''] = ciphertext.split('|');
    const opensAt = roundTime(chain, Number(round));
    if (opensAt > now()) return Promise.reject(new TooEarlyError(Number(round), opensAt));
    if (drandDown) return Promise.reject(new TypeError('fetch failed'));
    return Promise.resolve(new Uint8Array(Buffer.from(body, 'base64')));
  },
});

describe('revealAndScore', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  // A fresh database per test: the job works on every pool at once, so tests can't share one.
  beforeEach(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterEach(async () => {
    await connection.close();
  });

  /** One round of two matches and two players, each with sealed picks for both. */
  const setUp = async (pickStyle: PickStyle = 'home_away') => {
    const round = await make.round(15);
    const first = await make.match({ roundId: round.id, kickoffAt: kickoff });
    const second = await make.match({
      roundId: round.id,
      kickoffAt: new Date(kickoff.getTime() + 2.5 * 3_600_000),
    });
    const ana = await make.user('Ana');
    const pool = await make.pool(round.seasonId, ana.id, pickStyle);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id });
    const ben = await make.user('Ben');
    const benIn = await make.membership({ poolId: pool.id, userId: ben.id });
    const seal = async (userId: string, matchId: string, tap: Tap, sealedTo = deadlineRound) => ({
      userId,
      matchId,
      sideDrandRound: sealedTo,
      sideCiphertext: await fakeTimelock(() => kickoff).seal(
        sealedTo,
        encodePick({ userId, matchId, part: 'tap', tap }),
      ),
    });
    const sealScore = async (userId: string, matchId: string, home: number, away: number) => ({
      scoreDrandRound: deadlineRound,
      scoreCiphertext: await fakeTimelock(() => kickoff).seal(
        deadlineRound,
        encodePick({ userId, matchId, part: 'score', score: { home, away } }),
      ),
    });
    return { round, first, second, pool, ana, ben, anaIn, benIn, seal, sealScore };
  };

  const setScore = (matchId: string, homeScore: number, awayScore: number) =>
    connection.db
      .insert(schema.results)
      .values({ matchId, homeScore, awayScore })
      .onConflictDoUpdate({ target: schema.results.matchId, set: { homeScore, awayScore } });

  const tableOf = (poolId: string) =>
    connection.db.query.roundStandings.findMany({ where: (r, { eq }) => eq(r.poolId, poolId) });

  const run = (now: Date, drandDown = false) =>
    revealAndScore({ db: connection.db, timelock: fakeTimelock(() => now, drandDown), chain, now });

  it('does nothing before the deadline', async () => {
    const { ana, first, seal } = await setUp();
    await connection.db.insert(schema.picks).values(await seal(ana.id, first.id, 'home'));

    expect(await run(new Date(kickoff.getTime() - 60_000))).toMatchObject({
      locked: 0,
      revealed: 0,
    });
  });

  it.each([
    ['postponed', { status: 'postponed' }],
    ['moved to Monday', { kickoffAt: new Date('2026-12-14T20:00:00Z') }],
  ] as const)(
    'keeps picks closed until everyone is locked out when the first match is %s (#641)',
    async (_, change) => {
      const { round, first, second, ana, seal } = await setUp();
      const pick = await seal(ana.id, second.id, 'away');
      const saved = await saveSealedPicks(connection.db, {
        userId: ana.id,
        roundId: round.id,
        picks: [
          {
            matchId: second.id,
            part: 'tap',
            ciphertext: pick.sideCiphertext,
            drandRound: pick.sideDrandRound,
          },
        ],
        deadline: kickoff,
        now: new Date(kickoff.getTime() - 86_400_000),
      });
      expect(saved).toMatchObject({ status: 'saved' });
      await connection.db
        .insert(schema.matches)
        .values(first)
        .onConflictDoUpdate({ target: schema.matches.id, set: change });

      expect(await run(new Date(kickoff.getTime() - 1))).toMatchObject({ locked: 0, revealed: 0 });
      // The second match hasn't kicked off yet, and the pick can be read: nobody can still pick.
      expect(await run(afterKickoff)).toMatchObject({ locked: 1, revealed: 1 });
      const locked = await connection.db.query.rounds.findFirst({
        where: (r, { eq }) => eq(r.id, round.id),
      });
      expect(locked?.lockedAt).toEqual(kickoff);
    },
  );

  it('locks the round, opens its picks and scores them as results come in', async () => {
    const { round, first, second, pool, ana, ben, anaIn, benIn, seal } = await setUp();
    await connection.db
      .insert(schema.picks)
      .values([
        await seal(ana.id, first.id, 'home'),
        await seal(ana.id, second.id, 'away'),
        await seal(ben.id, first.id, 'away'),
      ]);

    const opened = await run(afterKickoff);
    expect(opened).toMatchObject({ locked: 1, revealed: 3, discarded: 0, failed: 0 });
    const locked = await connection.db.query.rounds.findFirst({
      where: (r, { eq }) => eq(r.id, round.id),
    });
    expect(locked?.lockedAt).toEqual(kickoff);
    const sides = await connection.db.query.picks.findMany({
      columns: { userId: true, matchId: true, side: true },
      where: (p, { eq }) => eq(p.userId, ana.id),
    });
    expect(sides).toEqual(
      expect.arrayContaining([
        { userId: ana.id, matchId: first.id, side: 'home' },
        { userId: ana.id, matchId: second.id, side: 'away' },
      ]),
    );

    // The first match finishes 1-0 to the home side.
    await connection.db
      .insert(schema.matches)
      .values({ ...first, status: 'finished' })
      .onConflictDoUpdate({ target: schema.matches.id, set: { status: 'finished' } });
    await setScore(first.id, 1, 0);
    expect((await run(afterKickoff)).standingsChanged).toBeGreaterThan(0);
    const table = await tableOf(pool.id);
    expect(table.map((r) => [r.membershipId, r.totalPoints, r.rank])).toEqual(
      expect.arrayContaining([
        [anaIn.id, 1, 1],
        [benIn.id, 0, 2],
      ]),
    );

    // A correction to 1-1 hands the point to the away pick (a draw counts for away).
    await setScore(first.id, 1, 1);
    expect((await run(afterKickoff)).standingsChanged).toBe(2);
    const corrected = await tableOf(pool.id);
    expect(corrected.map((r) => [r.membershipId, r.totalPoints, r.rank])).toEqual(
      expect.arrayContaining([
        [anaIn.id, 0, 2],
        [benIn.id, 1, 1],
      ]),
    );

    // Nothing new: nothing written.
    expect(await run(afterKickoff)).toMatchObject({ locked: 0, revealed: 0, standingsChanged: 0 });
  });

  it('opens one batch a run, and scores the round only once all its picks are open', async () => {
    const { first, second, pool, ana, ben, anaIn, benIn, seal } = await setUp();
    await connection.db
      .insert(schema.picks)
      .values([
        await seal(ana.id, first.id, 'home'),
        await seal(ana.id, second.id, 'away'),
        await seal(ben.id, first.id, 'away'),
      ]);
    await setScore(first.id, 1, 0);
    const runBatch = (batch: number) =>
      revealAndScore({
        db: connection.db,
        timelock: fakeTimelock(() => afterKickoff),
        chain,
        now: afterKickoff,
        batch,
      });

    expect(await runBatch(2)).toMatchObject({ revealed: 2, more: true, standingsChanged: 0 });
    expect(await tableOf(pool.id)).toEqual([]);

    expect(await runBatch(2)).toMatchObject({ revealed: 1, more: false });
    expect((await tableOf(pool.id)).map((r) => r.membershipId)).toEqual(
      expect.arrayContaining([anaIn.id, benIn.id]),
    );
    expect(await runBatch(2)).toMatchObject({ revealed: 0, more: false });
  });

  it('discards a pick copied from another player', async () => {
    const { first, ana, ben, seal } = await setUp();
    // Ben stores a copy of Ana's sealed pick in his own row.
    const anas = await seal(ana.id, first.id, 'home');
    await connection.db.insert(schema.picks).values([anas, { ...anas, userId: ben.id }]);

    expect(await run(afterKickoff)).toMatchObject({ revealed: 1, discarded: 1 });
    expect(
      await connection.db.query.picks.findMany({
        where: (p, { eq }) => eq(p.userId, ben.id),
      }),
    ).toEqual([]);
  });

  it('keeps a pick sealed and reports it when drand can’t be reached', async () => {
    const { first, ana, seal } = await setUp();
    await connection.db.insert(schema.picks).values(await seal(ana.id, first.id, 'home'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(await run(afterKickoff, true)).toMatchObject({ revealed: 0, failed: 1 });
    expect(errors).toHaveBeenCalledWith('A sealed pick could not be opened', 'TypeError');
    const still = await connection.db.query.picks.findFirst({
      where: (p, { eq }) => eq(p.userId, ana.id),
    });
    expect(still?.side).toBeNull();
    errors.mockRestore();
  });

  it('opens taps and scores in the same run, and scores a score league by the score', async () => {
    const { first, pool, ana, ben, anaIn, benIn, seal, sealScore } = await setUp('score');
    await connection.db.insert(schema.picks).values([
      { ...(await seal(ana.id, first.id, 'away')), ...(await sealScore(ana.id, first.id, 2, 1)) },
      { userId: ben.id, matchId: first.id, ...(await sealScore(ben.id, first.id, 1, 0)) },
    ]);
    await connection.db
      .insert(schema.matches)
      .values({ ...first, status: 'finished' })
      .onConflictDoUpdate({ target: schema.matches.id, set: { status: 'finished' } });
    await setScore(first.id, 2, 1);

    expect(await run(afterKickoff)).toMatchObject({ revealed: 3, discarded: 0 });
    const opened = await connection.db.query.picks.findMany({
      columns: { userId: true, side: true, homeGoals: true, awayGoals: true },
      where: (p, { eq }) => eq(p.matchId, first.id),
    });
    expect(opened).toEqual(
      expect.arrayContaining([
        { userId: ana.id, side: 'away', homeGoals: 2, awayGoals: 1 },
        { userId: ben.id, side: null, homeGoals: 1, awayGoals: 0 },
      ]),
    );
    // Ana's exact score is worth 3, Ben's right result 1. Ana's Away tap counts for nothing here.
    const table = await tableOf(pool.id);
    expect(table.map((r) => [r.membershipId, r.totalPoints, r.exact])).toEqual(
      expect.arrayContaining([
        [anaIn.id, 3, 1],
        [benIn.id, 1, 0],
      ]),
    );
  });

  it('discards a tap stored as the score', async () => {
    const { first, ana, seal } = await setUp();
    const tap = await seal(ana.id, first.id, 'home');
    await connection.db.insert(schema.picks).values({
      userId: ana.id,
      matchId: first.id,
      scoreCiphertext: tap.sideCiphertext,
      scoreDrandRound: tap.sideDrandRound,
    });

    expect(await run(afterKickoff)).toMatchObject({ revealed: 0, discarded: 1 });
  });

  it('leaves a pick sealed to a later round for a later run', async () => {
    const { first, ana, seal } = await setUp();
    // The column says it can open, but the ciphertext is sealed further ahead.
    const late = await seal(ana.id, first.id, 'home', deadlineRound + 100);
    await connection.db.insert(schema.picks).values({ ...late, sideDrandRound: deadlineRound });

    expect(await run(afterKickoff)).toMatchObject({ revealed: 0, failed: 0, discarded: 0 });
  });
});

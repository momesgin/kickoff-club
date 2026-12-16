// @vitest-environment node
import { encodePick, roundAt, roundTime, TooEarlyError } from '@kickoff/core';
import { schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { revealAndScore } from './run.ts';

import type { DrandChain, Side, Timelock } from '@kickoff/core';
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
  const setUp = async () => {
    const round = await make.round(15);
    const first = await make.match({ roundId: round.id, kickoffAt: kickoff });
    const second = await make.match({
      roundId: round.id,
      kickoffAt: new Date(kickoff.getTime() + 2.5 * 3_600_000),
    });
    const ana = await make.user('Ana');
    const pool = await make.pool(round.seasonId, ana.id);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id });
    const benIn = await make.membership({ poolId: pool.id, userId: (await make.user('Ben')).id });
    const seal = async (
      membershipId: string,
      matchId: string,
      side: Side,
      sealedTo = deadlineRound,
    ) => ({
      membershipId,
      matchId,
      drandRound: sealedTo,
      ciphertext: await fakeTimelock(() => kickoff).seal(
        sealedTo,
        encodePick({ membershipId, matchId, side }),
      ),
    });
    return { round, first, second, pool, anaIn, benIn, seal };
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
    const { anaIn, first, seal } = await setUp();
    await connection.db.insert(schema.picks).values(await seal(anaIn.id, first.id, 'home'));

    expect(await run(new Date(kickoff.getTime() - 60_000))).toMatchObject({
      locked: 0,
      revealed: 0,
    });
  });

  it('locks the round, opens its picks and scores them as results come in', async () => {
    const { round, first, second, pool, anaIn, benIn, seal } = await setUp();
    await connection.db
      .insert(schema.picks)
      .values([
        await seal(anaIn.id, first.id, 'home'),
        await seal(anaIn.id, second.id, 'away'),
        await seal(benIn.id, first.id, 'away'),
      ]);

    const opened = await run(afterKickoff);
    expect(opened).toMatchObject({ locked: 1, revealed: 3, discarded: 0, failed: 0 });
    const locked = await connection.db.query.rounds.findFirst({
      where: (r, { eq }) => eq(r.id, round.id),
    });
    expect(locked?.lockedAt).toEqual(kickoff);
    const sides = await connection.db.query.picks.findMany({
      columns: { membershipId: true, matchId: true, side: true },
      where: (p, { eq }) => eq(p.membershipId, anaIn.id),
    });
    expect(sides).toEqual(
      expect.arrayContaining([
        { membershipId: anaIn.id, matchId: first.id, side: 'home' },
        { membershipId: anaIn.id, matchId: second.id, side: 'away' },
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
    const { first, second, pool, anaIn, benIn, seal } = await setUp();
    await connection.db
      .insert(schema.picks)
      .values([
        await seal(anaIn.id, first.id, 'home'),
        await seal(anaIn.id, second.id, 'away'),
        await seal(benIn.id, first.id, 'away'),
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
    const { first, anaIn, benIn, seal } = await setUp();
    // Ben stores a copy of Ana's sealed pick in his own row.
    const anas = await seal(anaIn.id, first.id, 'home');
    await connection.db.insert(schema.picks).values([anas, { ...anas, membershipId: benIn.id }]);

    expect(await run(afterKickoff)).toMatchObject({ revealed: 1, discarded: 1 });
    expect(
      await connection.db.query.picks.findMany({
        where: (p, { eq }) => eq(p.membershipId, benIn.id),
      }),
    ).toEqual([]);
  });

  it('keeps a pick sealed and reports it when drand can’t be reached', async () => {
    const { first, anaIn, seal } = await setUp();
    await connection.db.insert(schema.picks).values(await seal(anaIn.id, first.id, 'home'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(await run(afterKickoff, true)).toMatchObject({ revealed: 0, failed: 1 });
    expect(errors).toHaveBeenCalledWith('A sealed pick could not be opened', 'TypeError');
    const still = await connection.db.query.picks.findFirst({
      where: (p, { eq }) => eq(p.membershipId, anaIn.id),
    });
    expect(still?.side).toBeNull();
    errors.mockRestore();
  });

  it('leaves a pick sealed to a later round for a later run', async () => {
    const { first, anaIn, seal } = await setUp();
    // The column says it can open, but the ciphertext is sealed further ahead.
    const late = await seal(anaIn.id, first.id, 'home', deadlineRound + 100);
    await connection.db.insert(schema.picks).values({ ...late, drandRound: deadlineRound });

    expect(await run(afterKickoff)).toMatchObject({ revealed: 0, failed: 0, discarded: 0 });
  });
});

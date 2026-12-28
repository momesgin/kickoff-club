// @vitest-environment node
import { createTlockTimelock, encodePick, QUICKNET, roundAt, sealPick } from '@kickoff/core';
import { findCurrentRound, listMyRoundPicks, schema } from '@kickoff/db';
import { createTestDatabase, fixtures } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { clearPicks, SUBMIT_LIMIT, submitPicks } from './submit.ts';

import type { DatabaseConnection } from '@kickoff/db';

const kickoff = new Date('2026-12-12T12:30:00Z');
const friday = new Date('2026-12-11T10:00:00Z');

describe('submitPicks', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;
  const timelock = createTlockTimelock();

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async () => {
    const round = await make.round();
    const user = await make.user();
    const pool = await make.pool(round.seasonId, user.id);
    const membership = await make.membership({ poolId: pool.id, userId: user.id });
    const match = await make.match({ roundId: round.id, kickoffAt: kickoff });
    const seal = async (deadline = kickoff) =>
      (
        await sealPick(
          timelock,
          QUICKNET,
          { userId: user.id, matchId: match.id, part: 'tap', tap: 'home' },
          deadline,
        )
      ).ciphertext;
    const input = async (ciphertext?: string) => ({
      membershipId: membership.id,
      roundId: round.id,
      picks: [{ matchId: match.id, part: 'tap', ciphertext: ciphertext ?? (await seal()) }],
    });
    return { round, user, membership, match, seal, input };
  };

  it('takes picks up to the old deadline after the first match is postponed (#641)', async () => {
    const { user, round, match, seal, input } = await setUp();
    const sunday = new Date('2026-12-13T15:00:00Z');
    await make.match({ roundId: round.id, kickoffAt: sunday });
    await submitPicks(connection.db, user.id, await input(), friday);
    await connection.db
      .insert(schema.matches)
      .values(match)
      .onConflictDoUpdate({ target: schema.matches.id, set: { kickoffAt: sunday } });

    const current = await findCurrentRound(connection.db, round.seasonId, friday);
    expect(current?.window).toEqual({ state: 'open', deadline: kickoff });
    // Changing the pick: sealed to the old deadline it is fine, to the new kickoff it isn't.
    expect(await submitPicks(connection.db, user.id, await input(), friday)).toMatchObject({
      status: 'saved',
    });
    expect(
      await submitPicks(connection.db, user.id, await input(await seal(sunday)), friday),
    ).toMatchObject({ status: 'invalid' });
    expect(await submitPicks(connection.db, user.id, await input(), kickoff)).toEqual({
      status: 'locked',
    });
  });

  it('refuses a round My picks doesn’t show yet, so nobody can fix its deadline (#641)', async () => {
    const { user, round, membership, seal } = await setUp();
    const nextKickoff = new Date('2026-12-19T12:30:00Z');
    const next = await make.nextRound(round.seasonId, round.number + 1);
    const match = await make.match({ roundId: next.id, kickoffAt: nextKickoff });

    expect(
      await submitPicks(
        connection.db,
        user.id,
        {
          membershipId: membership.id,
          roundId: next.id,
          picks: [{ matchId: match.id, part: 'tap', ciphertext: await seal(nextKickoff) }],
        },
        friday,
      ),
    ).toMatchObject({ status: 'invalid' });
    const stored = await connection.db.query.rounds.findFirst({
      where: (r, { eq }) => eq(r.id, next.id),
    });
    expect(stored?.closesBy).toBeNull();
  });

  it('stores picks sealed to the deadline’s drand round', async () => {
    const { user, round, match, input } = await setUp();

    expect(await submitPicks(connection.db, user.id, await input(), friday)).toEqual({
      status: 'saved',
      saved: 1,
      heldTapMatchIds: [match.id],
      heldScoreMatchIds: [],
    });
    const [stored] = await listMyRoundPicks(connection.db, user.id, round.id);
    expect(stored?.side).toBeNull();
  });

  it('refuses a pick sealed to an earlier round, which would open before kickoff', async () => {
    const { user, seal, input } = await setUp();
    const early = await seal(new Date(kickoff.getTime() - 60_000));

    expect(await submitPicks(connection.db, user.id, await input(early), friday)).toMatchObject({
      status: 'invalid',
    });
  });

  it('refuses a plain pick sent instead of a sealed one', async () => {
    const { user, input } = await setUp();
    expect(await submitPicks(connection.db, user.id, await input('home'), friday)).toMatchObject({
      status: 'invalid',
    });
  });

  it('refuses someone else’s membership', async () => {
    const { input } = await setUp();
    const stranger = await make.user();
    expect(await submitPicks(connection.db, stranger.id, await input(), friday)).toMatchObject({
      status: 'invalid',
    });
  });

  it('stores a sealed score as its own part', async () => {
    const { user, round, match, membership } = await setUp();
    const { ciphertext } = await sealPick(
      timelock,
      QUICKNET,
      { userId: user.id, matchId: match.id, part: 'score', score: { home: 2, away: 2 } },
      kickoff,
    );

    expect(
      await submitPicks(
        connection.db,
        user.id,
        {
          membershipId: membership.id,
          roundId: round.id,
          picks: [{ matchId: match.id, part: 'score', ciphertext }],
        },
        friday,
      ),
    ).toEqual({ status: 'saved', saved: 1, heldTapMatchIds: [], heldScoreMatchIds: [match.id] });
    const [stored] = await listMyRoundPicks(connection.db, user.id, round.id);
    expect(stored).toMatchObject({ hasTap: false, hasScore: true, score: null });
  });

  it('refuses input in the wrong shape', async () => {
    const { user } = await setUp();
    expect(
      await submitPicks(connection.db, user.id, { picks: [{ side: 'home' }] }, friday),
    ).toMatchObject({ status: 'invalid' });
  });

  it('locks at the deadline', async () => {
    const { user, input } = await setUp();
    expect(await submitPicks(connection.db, user.id, await input(), kickoff)).toEqual({
      status: 'locked',
    });
  });

  it('says locked, not invalid, once My picks has moved on to the next round', async () => {
    const { user, round, input } = await setUp();
    const next = await make.nextRound(round.seasonId, round.number + 1);
    await make.match({ roundId: next.id, kickoffAt: new Date('2026-12-19T12:30:00Z') });

    expect(await submitPicks(connection.db, user.id, await input(), kickoff)).toEqual({
      status: 'locked',
    });
  });

  it('limits how often someone can submit', async () => {
    const { user, input } = await setUp();
    const body = await input();
    const results = [];
    for (let i = 0; i <= SUBMIT_LIMIT.limit; i += 1) {
      results.push((await submitPicks(connection.db, user.id, body, friday)).status);
    }
    expect(results.at(-1)).toBe('rate-limited');
    expect(results.slice(0, -1).every((s) => s === 'saved')).toBe(true);
  });

  it('checks against the chain it is given', async () => {
    const { user, membership, match, round } = await setUp();
    const otherChain = { ...QUICKNET, hash: 'a'.repeat(64) };
    const ciphertext = await timelock.seal(
      roundAt(QUICKNET, kickoff),
      encodePick({ userId: user.id, matchId: match.id, part: 'tap', tap: 'away' }),
    );
    const result = await submitPicks(
      connection.db,
      user.id,
      {
        membershipId: membership.id,
        roundId: round.id,
        picks: [{ matchId: match.id, part: 'tap', ciphertext }],
      },
      friday,
      otherChain,
    );
    expect(result).toMatchObject({ status: 'invalid' });
  });

  describe('clearPicks (#484)', () => {
    it('takes back a saved pick before the deadline', async () => {
      const { user, round, match, membership, input } = await setUp();
      await submitPicks(connection.db, user.id, await input(), friday);

      expect(
        await clearPicks(
          connection.db,
          user.id,
          { membershipId: membership.id, roundId: round.id, matchIds: [match.id] },
          friday,
        ),
      ).toEqual({ status: 'saved', saved: 1, heldTapMatchIds: [], heldScoreMatchIds: [] });
      expect(await listMyRoundPicks(connection.db, user.id, round.id)).toEqual([]);
    });

    it('refuses someone else’s membership, the wrong shape and a locked round', async () => {
      const { user, round, match, membership } = await setUp();
      const stranger = await make.user();
      const body = { membershipId: membership.id, roundId: round.id, matchIds: [match.id] };

      expect(await clearPicks(connection.db, stranger.id, body, friday)).toMatchObject({
        status: 'invalid',
      });
      expect(
        await clearPicks(connection.db, user.id, { ...body, matchIds: ['home'] }, friday),
      ).toMatchObject({ status: 'invalid' });
      expect(await clearPicks(connection.db, user.id, body, kickoff)).toEqual({
        status: 'locked',
      });
    });
  });
});

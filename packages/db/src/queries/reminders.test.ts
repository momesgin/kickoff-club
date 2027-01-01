import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { matches as matchTable } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { poolRules, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { claimReminder, listReminderCandidates, releaseReminder } from './reminders.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-13T08:00:00Z');
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

describe('deadline reminders', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A round in its own competition, with one pool and its admin. */
  const league = async (kickoffs: readonly number[]) => {
    const round = await make.round();
    const matches = [];
    for (const hours of kickoffs) {
      matches.push(await make.match({ roundId: round.id, kickoffAt: hoursFromNow(hours) }));
    }
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    return { round, matches, pool };
  };

  const player = async (poolId: string) => {
    const user = await make.user();
    const membership = await make.membership({ poolId, userId: user.id });
    return { user, membership };
  };

  /** A second pool in the same season, with its own name. */
  const workLeague = async (seasonId: string) => {
    const other = await make.pool(seasonId, (await make.user('Other admin')).id);
    await connection.db.update(pools).set({ name: 'Work league' }).where(eq(pools.id, other.id));
    return other;
  };

  const pick = (userId: string, matchId: string) =>
    connection.db
      .insert(picks)
      .values({ userId, matchId, sideCiphertext: 'sealed', sideDrandRound: 1 });

  const typeScore = (userId: string, matchId: string) =>
    connection.db
      .insert(picks)
      .values({ userId, matchId, scoreCiphertext: 'sealed', scoreDrandRound: 1 })
      .onConflictDoUpdate({
        target: [picks.userId, picks.matchId],
        set: { scoreCiphertext: 'sealed', scoreDrandRound: 1 },
      });

  /** The season's EPL: a competition league that reads scores (#471). */
  const epl = async (seasonId: string) => {
    const made = await make.pool(seasonId, (await make.user('Kickoff Club')).id, 'score');
    await connection.db
      .update(pools)
      .set({ name: 'EPL', kind: 'competition', createdBy: null })
      .where(eq(pools.id, made.id));
    return made;
  };

  const forRound = async (roundId: string) =>
    (await listReminderCandidates(connection.db, now)).filter((c) => c.roundId === roundId);

  it('lists players with missing picks in a round that locks within a day', async () => {
    const { round, matches, pool } = await league([3, 5, 30]);
    const [first, second] = matches;
    const lazy = await player(pool.id);
    const half = await player(pool.id);
    const done = await player(pool.id);
    await pick(half.user.id, first?.id ?? '');
    for (const match of matches) await pick(done.user.id, match.id);

    const candidates = await forRound(round.id);

    expect(candidates.map((c) => [c.userId, c.missing, c.total])).toEqual(
      expect.arrayContaining([
        [lazy.user.id, 3, 3],
        [half.user.id, 2, 3],
      ]),
    );
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({
      leagueNames: ['Friday Five-a-side'],
      roundTitle: 'Matchweek 1',
      reminder: 'two_hours',
      reminderTime: null,
      deadline: hoursFromNow(3),
    });
    expect(second).toBeDefined();
  });

  it('skips rounds further than a day away, locked rounds and empty rounds', async () => {
    const far = await league([30]);
    await player(far.pool.id);
    const started = await league([-1, 4]);
    await player(started.pool.id);

    expect(await forRound(far.round.id)).toEqual([]);
    expect(await forRound(started.round.id)).toEqual([]);
  });

  it('reminds before the deadline saved picks fixed, not the next kickoff (#641)', async () => {
    const { round, matches, pool } = await league([3, 30]);
    const [first] = matches;
    const waiting = await player(pool.id);
    await connection.db
      .update(rounds)
      .set({ closesBy: hoursFromNow(3) })
      .where(eq(rounds.id, round.id));
    await connection.db
      .update(matchTable)
      .set({ status: 'postponed' })
      .where(eq(matchTable.id, first?.id ?? ''));

    expect(await forRound(round.id)).toMatchObject([
      { userId: waiting.user.id, deadline: hoursFromNow(3), missing: 1, total: 1 },
    ]);
  });

  it('leaves out players with reminders off, who left, or not yet approved', async () => {
    const { round, pool } = await league([2]);
    const off = await player(pool.id);
    await connection.db.update(users).set({ reminder: 'off' }).where(eq(users.id, off.user.id));
    await make.membership({ poolId: pool.id, userId: (await make.user()).id, status: 'left' });
    await make.membership({ poolId: pool.id, userId: (await make.user()).id, status: 'pending' });
    await make.membership({ poolId: pool.id, placeholderName: 'Imported Ira' });

    expect(await forRound(round.id)).toEqual([]);
  });

  it('does not count postponed matches as missing', async () => {
    const { round, matches, pool } = await league([2, 4]);
    const [, postponed] = matches;
    await make.match({
      roundId: round.id,
      kickoffAt: hoursFromNow(6),
      status: 'postponed',
    });
    const someone = await player(pool.id);
    for (const match of matches) await pick(someone.user.id, match.id);
    expect(postponed).toBeDefined();

    expect(await forRound(round.id)).toEqual([]);
  });

  it('lists a player in two leagues once, naming both leagues (#448)', async () => {
    const { round, matches, pool } = await league([2, 4]);
    const [first] = matches;
    const other = await workLeague(round.seasonId);
    const both = await player(pool.id);
    await make.membership({ poolId: other.id, userId: both.user.id });
    await pick(both.user.id, first?.id ?? '');

    const candidates = await forRound(round.id);

    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      userId: both.user.id,
      leagueNames: ['Friday Five-a-side', 'Work league'],
      missing: 1,
      total: 2,
    });
  });

  it('leaves out a player in two leagues who has picked every match', async () => {
    const { round, matches, pool } = await league([2, 4]);
    const other = await workLeague(round.seasonId);
    const both = await player(pool.id);
    await make.membership({ poolId: other.id, userId: both.user.id });
    for (const match of matches) await pick(both.user.id, match.id);

    expect(await forRound(round.id)).toEqual([]);
  });

  it('reminds a player who is only in EPL and has never picked (#731)', async () => {
    const { round } = await league([2, 4]);
    const league2 = await epl(round.seasonId);
    const newcomer = await player(league2.id);

    expect(await forRound(round.id)).toEqual([
      expect.objectContaining({
        userId: newcomer.user.id,
        leagueNames: ['EPL'],
        missing: 2,
        total: 2,
      }),
    ]);
  });

  it('leaves out a player in EPL and a friends’ league who has picked every match (#731)', async () => {
    const { round, matches, pool } = await league([2, 4]);
    const league2 = await epl(round.seasonId);
    const friend = await player(pool.id);
    await make.membership({ poolId: league2.id, userId: friend.user.id });
    // My picks saves a tap and a score for each match in a Home/Away league.
    for (const match of matches) {
      await pick(friend.user.id, match.id);
      await typeScore(friend.user.id, match.id);
    }

    expect(await forRound(round.id)).toEqual([]);
  });

  it('leaves EPL out until its first matchweek (#653)', async () => {
    const { round } = await league([2]);
    const later = await make.nextRound(round.seasonId, 2);
    const league2 = await epl(round.seasonId);
    await connection.db
      .update(poolRules)
      .set({ startsFromRoundId: later.id })
      .where(eq(poolRules.poolId, league2.id));
    await player(league2.id);

    expect(await forRound(round.id)).toEqual([]);
  });

  it('counts missing scores in EPL for a player in a friends’ league too (#471)', async () => {
    const { round, matches, pool } = await league([2, 4]);
    const [first] = matches;
    const league2 = await epl(round.seasonId);
    const both = await player(pool.id);
    await make.membership({ poolId: league2.id, userId: both.user.id });
    await pick(both.user.id, first?.id ?? '');
    await typeScore(both.user.id, first?.id ?? '');

    expect(await forRound(round.id)).toEqual([
      expect.objectContaining({
        userId: both.user.id,
        leagueNames: ['EPL', 'Friday Five-a-side'],
        missing: 1,
        total: 2,
      }),
    ]);
  });

  it('counts a tap without a score as missing in a score league', async () => {
    const { round, matches, pool } = await league([2]);
    await connection.db
      .update(poolRules)
      .set({ pickStyle: 'score' })
      .where(eq(poolRules.poolId, pool.id));
    const tapper = await player(pool.id);
    await pick(tapper.user.id, matches[0]?.id ?? '');

    expect(await forRound(round.id)).toEqual([
      expect.objectContaining({ userId: tapper.user.id, missing: 1, total: 1 }),
    ]);
  });

  it('leaves out a league that starts with a later round (#653)', async () => {
    const { round, pool } = await league([3]);
    const later = await make.nextRound(round.seasonId, 2);
    const work = await workLeague(round.seasonId);
    const startFrom = (roundId: string) =>
      connection.db
        .update(poolRules)
        .set({ startsFromRoundId: roundId })
        .where(eq(poolRules.poolId, work.id));
    const both = await player(pool.id);
    await make.membership({ poolId: work.id, userId: both.user.id });
    await player(work.id);

    await startFrom(later.id);
    const before = await forRound(round.id);
    expect(before.map((c) => [c.userId, c.leagueNames])).toEqual([
      [both.user.id, ['Friday Five-a-side']],
    ]);

    await startFrom(round.id);
    expect(await forRound(round.id)).toHaveLength(2);
  });

  it('claims each reminder once, and can give a claim back', async () => {
    const { round, pool } = await league([2]);
    const { user } = await player(pool.id);
    const claim = { userId: user.id, roundId: round.id, now };

    expect(await claimReminder(connection.db, claim)).toBe(true);
    expect(await claimReminder(connection.db, claim)).toBe(false);
    expect(await forRound(round.id)).toEqual([]);

    await releaseReminder(connection.db, claim);
    expect(await forRound(round.id)).toHaveLength(1);
  });
});

import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { createPool, listOpenSeasons, listStartRounds } from './create-pool.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);
const now = at('2026-12-10T12:00:00Z');

describe('create pool queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A season with a finished round 1, round 2 open until Saturday and round 3 after it. */
  const season = async () => {
    const first = await make.round(1);
    const [second, third] = await connection.db
      .insert(rounds)
      .values([
        { seasonId: first.seasonId, number: 2 },
        { seasonId: first.seasonId, number: 3 },
      ])
      .returning();
    if (!second || !third) throw new Error('rounds not created');
    const [home, away] = [await make.team(), await make.team()];
    const teams = { homeTeamId: home.id, awayTeamId: away.id };
    await make.match({ roundId: first.id, kickoffAt: at('2026-12-06T15:00:00Z'), ...teams });
    await make.match({ roundId: second.id, kickoffAt: at('2026-12-12T15:00:00Z'), ...teams });
    await make.match({
      roundId: third.id,
      kickoffAt: at('2026-12-19T15:00:00Z'),
      homeTeamId: away.id,
      awayTeamId: home.id,
    });
    return { seasonId: first.seasonId, first, second, third };
  };

  const input = (seasonId: string, adminId: string) =>
    ({
      seasonId,
      name: 'Sunday Picks',
      prizeNote: 'Winner buys nothing',
      startFrom: 'season',
      adminId,
      now,
    }) as const;

  it('lists open seasons with their teams and matches', async () => {
    const { seasonId } = await season();
    const open = await listOpenSeasons(connection.db, '2026-12-10');
    expect(open.find((row) => row.seasonId === seasonId)).toEqual({
      seasonId,
      seasonName: '2026/27',
      competitionName: 'Test League',
      competitionSlug: expect.any(String) as string,
      roundLabel: 'Matchweek',
      matchCount: 3,
      teamCount: 2,
    });
    expect(
      (await listOpenSeasons(connection.db, '2027-06-01')).some((row) => row.seasonId === seasonId),
    ).toBe(false);
  });

  it('creates the pool, its rules and the creator as admin', async () => {
    const { seasonId } = await season();
    const me = await make.user();

    const result = await createPool(connection.db, input(seasonId, me.id));
    if (result.status !== 'created') throw new Error(result.status);

    const [pool] = await connection.db.select().from(pools).where(eq(pools.id, result.poolId));
    expect(pool).toMatchObject({
      name: 'Sunday Picks',
      prizeNote: 'Winner buys nothing',
      visibility: 'private',
    });
    expect(pool?.inviteCode).toMatch(/^[\w-]{22}$/);
    const [rules] = await connection.db
      .select()
      .from(poolRules)
      .where(eq(poolRules.poolId, result.poolId));
    expect(rules).toMatchObject({
      pickStyle: 'score',
      missedPickPoints: 0,
      startsFromRoundId: null,
    });
    expect(
      await connection.db
        .select({ userId: memberships.userId, role: memberships.role, status: memberships.status })
        .from(memberships)
        .where(eq(memberships.poolId, result.poolId)),
    ).toEqual([{ userId: me.id, role: 'admin', status: 'active' }]);
  });

  it('makes a public league when asked (#527)', async () => {
    const { seasonId } = await season();
    const me = await make.user();

    const result = await createPool(connection.db, {
      ...input(seasonId, me.id),
      visibility: 'public',
    });
    if (result.status !== 'created') throw new Error(result.status);

    const [pool] = await connection.db
      .select({ visibility: pools.visibility })
      .from(pools)
      .where(eq(pools.id, result.poolId));
    expect(pool).toEqual({ visibility: 'public' });
  });

  it('starts from the round still open for picks, or the next one between rounds', async () => {
    const { seasonId, second, third } = await season();
    const me = await make.user();
    const startOf = async (when: Date) => {
      const result = await createPool(connection.db, {
        ...input(seasonId, me.id),
        startFrom: 'next',
        now: when,
      });
      if (result.status !== 'created') throw new Error(result.status);
      const [rules] = await connection.db
        .select({ startsFromRoundId: poolRules.startsFromRoundId })
        .from(poolRules)
        .where(eq(poolRules.poolId, result.poolId));
      return rules?.startsFromRoundId;
    };

    expect(await startOf(now)).toBe(second.id);
    // Saturday evening: round 2 has kicked off, so round 3 is next.
    expect(await startOf(at('2026-12-12T18:00:00Z'))).toBe(third.id);
  });

  it('starts from a chosen round while its picks are open (#661)', async () => {
    const { seasonId, third } = await season();
    const me = await make.user();
    const startAt = (startFrom: number) =>
      createPool(connection.db, { ...input(seasonId, me.id), startFrom });

    const result = await startAt(3);
    if (result.status !== 'created') throw new Error(result.status);
    const [rules] = await connection.db
      .select({ startsFromRoundId: poolRules.startsFromRoundId })
      .from(poolRules)
      .where(eq(poolRules.poolId, result.poolId));
    expect(rules?.startsFromRoundId).toBe(third.id);

    // Round 1 has kicked off, and there is no round 4.
    expect(await startAt(1)).toEqual({ status: 'round-locked' });
    expect(await startAt(4)).toEqual({ status: 'round-locked' });
  });

  it('lists the rounds a new league can start from (#661)', async () => {
    const { seasonId } = await season();
    const second = { number: 2, deadline: at('2026-12-12T15:00:00Z') };
    const third = { number: 3, deadline: at('2026-12-19T15:00:00Z') };

    expect(await listStartRounds(connection.db, seasonId, now)).toEqual({
      seasonStarted: true,
      rounds: [
        { ...second, takesPoints: true },
        { ...third, takesPoints: true },
      ],
    });
    const early = await listStartRounds(connection.db, seasonId, at('2026-12-01T12:00:00Z'));
    expect(early.seasonStarted).toBe(false);
    expect(early.rounds.map(({ number }) => number)).toEqual([1, 2, 3]);
    const late = await listStartRounds(connection.db, seasonId, at('2026-12-20T00:00:00Z'));
    expect(late).toEqual({ seasonStarted: true, rounds: [] });

    // A round 3 match moved forward locks round 3 first, so a league from round 2 takes no points.
    await connection.db
      .update(rounds)
      .set({ lockedAt: at('2026-12-09T15:00:00Z') })
      .where(and(eq(rounds.seasonId, seasonId), eq(rounds.number, 3)));
    expect(await listStartRounds(connection.db, seasonId, now)).toEqual({
      seasonStarted: true,
      rounds: [{ ...second, takesPoints: false }],
    });
  });

  it('refuses a season that has ended, or with no round left to start from', async () => {
    const { seasonId } = await season();
    const me = await make.user();
    expect(
      await createPool(connection.db, {
        ...input(seasonId, me.id),
        now: at('2027-06-01T00:00:00Z'),
      }),
    ).toEqual({ status: 'season-closed' });
    expect(
      await createPool(connection.db, {
        ...input(seasonId, me.id),
        startFrom: 'next',
        now: at('2026-12-20T00:00:00Z'),
      }),
    ).toEqual({ status: 'season-closed' });
  });
});

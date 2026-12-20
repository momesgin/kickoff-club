import { computeStandings } from '@kickoff/core';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { matches, results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  clearRescore,
  listPoolsToRescore,
  loadPoolScoring,
  readRescoreVersion,
  saveStandings,
} from './standings.ts';

import type { DatabaseConnection } from '../database.ts';

const kickoff = (round: number) => new Date(Date.UTC(2026, 7, 15 + 7 * round, 14));
const sides = ['home', 'away'] as const;

describe('scoring only what changed', () => {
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
   * A season of four rounds of three matches, two pools of four players, every match picked. The
   * first `lockedRounds` rounds are locked, with their picks open and every match finished.
   */
  const setUp = async (lockedRounds = 3) => {
    const first = await make.round(1);
    const later = await connection.db
      .insert(rounds)
      .values([2, 3, 4].map((number) => ({ seasonId: first.seasonId, number })))
      .returning();
    const seasonRounds = [first, ...later];
    const roundMatches = await Promise.all(
      seasonRounds.map(async (round) =>
        Promise.all(
          [0, 1, 2].map(async (i) =>
            make.match({
              roundId: round.id,
              kickoffAt: new Date(kickoff(round.number).getTime() + i * 3_600_000),
            }),
          ),
        ),
      ),
    );

    const owner = await make.user();
    const poolOf = async () => {
      const pool = await make.pool(first.seasonId, owner.id);
      const players = [];
      for (let i = 0; i < 4; i += 1) {
        const user = await make.user();
        players.push({
          ...(await make.membership({ poolId: pool.id, userId: user.id })),
          userId: user.id,
        });
      }
      return { pool, players };
    };
    const main = await poolOf();
    const other = await poolOf();

    for (const [r, round] of seasonRounds.entries()) {
      const these = roundMatches[r] ?? [];
      const locked = r < lockedRounds;
      for (const [m, match] of these.entries()) {
        if (locked) {
          await connection.db
            .update(matches)
            .set({ status: 'finished' })
            .where(eq(matches.id, match.id));
          await connection.db
            .insert(results)
            .values({ matchId: match.id, homeScore: (r + m) % 3, awayScore: m % 2 });
        }
        await connection.db.insert(picks).values(
          [...main.players, ...other.players].map((player, p) => ({
            userId: player.userId,
            matchId: match.id,
            sideCiphertext: 'c',
            sideDrandRound: 1,
            ...(locked && { side: sides[(p + m + r) % 2], sideRevealedAt: kickoff(round.number) }),
          })),
        );
      }
      if (locked) {
        await connection.db
          .update(rounds)
          .set({ lockedAt: kickoff(round.number) })
          .where(eq(rounds.id, round.id));
      }
    }
    return { seasonRounds, roundMatches, main, other };
  };

  const markOf = async (poolId: string) =>
    (await listPoolsToRescore(connection.db)).find((p) => p.poolId === poolId)?.fromRound ?? null;

  /** Scores the pool from where it is marked, as the reveal job does. */
  const rescoreChanged = async (poolId: string) => {
    const mark = (await listPoolsToRescore(connection.db)).find((p) => p.poolId === poolId);
    if (mark === undefined) return;
    const input = await loadPoolScoring(connection.db, poolId, mark.fromRound);
    if (input !== null) {
      await saveStandings(connection.db, poolId, computeStandings(input), input.fromRound);
    }
    await clearRescore(connection.db, poolId, mark.version);
  };

  const fullTable = async (poolId: string) => {
    const input = await loadPoolScoring(connection.db, poolId);
    return input === null ? [] : computeStandings(input);
  };

  const sorted = <T extends { roundId: string; membershipId: string }>(rows: readonly T[]) =>
    [...rows].sort((a, b) =>
      `${a.roundId}${a.membershipId}`.localeCompare(`${b.roundId}${b.membershipId}`),
    );

  const savedTable = async (poolId: string) =>
    sorted(
      await connection.db
        .select({
          roundId: roundStandings.roundId,
          membershipId: roundStandings.membershipId,
          roundPoints: roundStandings.roundPoints,
          exact: roundStandings.exact,
          correct: roundStandings.correct,
          wrong: roundStandings.wrong,
          missed: roundStandings.missed,
          totalPoints: roundStandings.totalPoints,
          rank: roundStandings.rank,
        })
        .from(roundStandings)
        .where(eq(roundStandings.poolId, poolId)),
    );

  it('marks every pool of the season from the round that locks', async () => {
    const { seasonRounds, main, other } = await setUp();
    await rescoreChanged(main.pool.id);
    await rescoreChanged(other.pool.id);
    expect(await markOf(main.pool.id)).toBeNull();

    await connection.db
      .update(rounds)
      .set({ lockedAt: kickoff(4) })
      .where(eq(rounds.id, seasonRounds[3]?.id ?? ''));

    expect(await markOf(main.pool.id)).toBe(4);
    expect(await markOf(other.pool.id)).toBe(4);
  });

  it('marks a score change only once the match is finished', async () => {
    const { seasonRounds, roundMatches, main } = await setUp();
    const match = roundMatches[3]?.[0];
    if (match === undefined) throw new Error('set up');
    await connection.db
      .update(rounds)
      .set({ lockedAt: kickoff(4) })
      .where(eq(rounds.id, seasonRounds[3]?.id ?? ''));
    await rescoreChanged(main.pool.id);

    // A goal while the match is live changes nothing the table counts.
    await connection.db.update(matches).set({ status: 'live' }).where(eq(matches.id, match.id));
    await connection.db.insert(results).values({ matchId: match.id, homeScore: 1, awayScore: 0 });
    expect(await markOf(main.pool.id)).toBeNull();

    await connection.db.update(matches).set({ status: 'finished' }).where(eq(matches.id, match.id));
    expect(await markOf(main.pool.id)).toBe(4);
    await rescoreChanged(main.pool.id);

    // A correction after the final whistle does.
    await connection.db
      .update(results)
      .set({ homeScore: 1, awayScore: 1 })
      .where(eq(results.matchId, match.id));
    expect(await markOf(main.pool.id)).toBe(4);
  });

  it('leaves rounds that are not locked alone', async () => {
    const { roundMatches, main } = await setUp();
    await rescoreChanged(main.pool.id);
    const match = roundMatches[3]?.[0];
    if (match === undefined) throw new Error('set up');

    await connection.db.update(matches).set({ status: 'finished' }).where(eq(matches.id, match.id));
    await connection.db.insert(results).values({ matchId: match.id, homeScore: 2, awayScore: 0 });

    expect(await markOf(main.pool.id)).toBeNull();
  });

  it('marks only the pool whose picks opened, from their round', async () => {
    const { seasonRounds, roundMatches, main, other } = await setUp();
    await connection.db
      .update(rounds)
      .set({ lockedAt: kickoff(4) })
      .where(eq(rounds.id, seasonRounds[3]?.id ?? ''));
    await rescoreChanged(main.pool.id);
    await rescoreChanged(other.pool.id);
    const player = main.players[0];
    const match = roundMatches[3]?.[1];
    if (player === undefined || match === undefined) throw new Error('set up');

    await connection.db
      .update(picks)
      .set({ side: 'home', sideRevealedAt: kickoff(4) })
      .where(and(eq(picks.userId, player.userId), eq(picks.matchId, match.id)));

    expect(await markOf(main.pool.id)).toBe(4);
    expect(await markOf(other.pool.id)).toBeNull();
  });

  it('marks every pool the player is in when their pick opens (#445)', async () => {
    const { seasonRounds, roundMatches, main, other } = await setUp();
    const player = main.players[0];
    const match = roundMatches[3]?.[1];
    if (player === undefined || match === undefined) throw new Error('set up');
    await make.membership({ poolId: other.pool.id, userId: player.userId });
    await connection.db
      .update(rounds)
      .set({ lockedAt: kickoff(4) })
      .where(eq(rounds.id, seasonRounds[3]?.id ?? ''));
    await rescoreChanged(main.pool.id);
    await rescoreChanged(other.pool.id);

    await connection.db
      .update(picks)
      .set({ side: 'home', sideRevealedAt: kickoff(4) })
      .where(and(eq(picks.userId, player.userId), eq(picks.matchId, match.id)));

    expect(await markOf(main.pool.id)).toBe(4);
    expect(await markOf(other.pool.id)).toBe(4);
  });

  it('marks the whole pool when a player joins or leaves', async () => {
    const { main } = await setUp();
    await rescoreChanged(main.pool.id);
    const player = main.players[0];
    if (player === undefined) throw new Error('set up');

    await connection.db
      .update(memberships)
      .set({ status: 'left' })
      .where(eq(memberships.id, player.id));
    expect(await markOf(main.pool.id)).toBe(1);
    await rescoreChanged(main.pool.id);

    await make.membership({
      poolId: main.pool.id,
      userId: (await make.user()).id,
      status: 'pending',
    });
    expect(await markOf(main.pool.id)).toBeNull();
  });

  it('keeps a change made while the pool was being scored', async () => {
    const { roundMatches, main } = await setUp();
    const version = await readRescoreVersion(connection.db, main.pool.id);
    const match = roundMatches[1]?.[0];
    if (version === null || match === undefined) throw new Error('set up');

    // A result in round 2 is corrected before the scoring of round 1 is saved.
    await connection.db
      .update(results)
      .set({ homeScore: 5, awayScore: 0 })
      .where(eq(results.matchId, match.id));
    await clearRescore(connection.db, main.pool.id, version);

    expect(await markOf(main.pool.id)).toBe(1);
  });

  it('writes the same table from the changed round as from the start', async () => {
    const { roundMatches, main } = await setUp();
    await rescoreChanged(main.pool.id);
    expect(await savedTable(main.pool.id)).toEqual(sorted(await fullTable(main.pool.id)));
    const [, , third] = roundMatches;
    const corrected = third?.[2];
    const changedPick = third?.[0];
    const player = main.players[2];
    if (corrected === undefined || changedPick === undefined || player === undefined) {
      throw new Error('set up');
    }

    // A late correction in round 3 and a pick change there.
    await connection.db
      .update(results)
      .set({ homeScore: 0, awayScore: 4 })
      .where(eq(results.matchId, corrected.id));
    await connection.db
      .update(picks)
      .set({ side: 'away', sideRevealedAt: kickoff(3) })
      .where(and(eq(picks.userId, player.userId), eq(picks.matchId, changedPick.id)));
    expect(await markOf(main.pool.id)).toBe(3);
    await rescoreChanged(main.pool.id);

    expect(await savedTable(main.pool.id)).toEqual(sorted(await fullTable(main.pool.id)));
  });

  it('starts at the changed round and leaves earlier rounds as they are', async () => {
    const { seasonRounds, roundMatches, main } = await setUp();
    await rescoreChanged(main.pool.id);
    const corrected = roundMatches[2]?.[0];
    const third = seasonRounds[2];
    if (corrected === undefined || third === undefined) throw new Error('set up');

    await connection.db
      .update(results)
      .set({ homeScore: 3, awayScore: 3 })
      .where(eq(results.matchId, corrected.id));
    const mark = (await listPoolsToRescore(connection.db)).find((p) => p.poolId === main.pool.id);
    expect(mark?.fromRound).toBe(3);
    const input = await loadPoolScoring(connection.db, main.pool.id, mark?.fromRound);

    expect(input?.fromRound).toBe(3);
    expect(input?.rounds.map((r) => r.id)).toEqual([third.id]);
    expect(input?.startTotals?.size).toBe(main.players.length);
    await rescoreChanged(main.pool.id);
    expect(await savedTable(main.pool.id)).toEqual(sorted(await fullTable(main.pool.id)));
  });

  it('loads the whole table when a player has no row in the round before', async () => {
    const { main } = await setUp();
    await rescoreChanged(main.pool.id);
    const player = main.players[0];
    if (player === undefined) throw new Error('set up');
    await connection.db.delete(roundStandings).where(eq(roundStandings.membershipId, player.id));

    const input = await loadPoolScoring(connection.db, main.pool.id, 3);

    expect(input?.fromRound).toBeUndefined();
    expect(input?.rounds).toHaveLength(3);
  });

  it('adds starting points to every total, from the start and from a changed round', async () => {
    const { roundMatches, main } = await setUp();
    await rescoreChanged(main.pool.id);
    const before = await savedTable(main.pool.id);
    const player = main.players[1];
    const corrected = roundMatches[2]?.[1];
    if (player === undefined || corrected === undefined) throw new Error('set up');

    await connection.db
      .update(memberships)
      .set({ startingPoints: 20 })
      .where(eq(memberships.id, player.id));
    expect(await markOf(main.pool.id)).toBe(1);
    await rescoreChanged(main.pool.id);
    const after = await savedTable(main.pool.id);

    expect(after.map(({ rank: _rank, ...row }) => row)).toEqual(
      before.map(({ rank: _rank, ...row }) =>
        row.membershipId === player.id ? { ...row, totalPoints: row.totalPoints + 20 } : row,
      ),
    );
    expect(after.filter((row) => row.membershipId === player.id).map((row) => row.rank)).toEqual([
      1, 1, 1,
    ]);

    // A later change scores from round 3, carrying the starting points on in the saved totals.
    await connection.db
      .update(results)
      .set({ homeScore: 2, awayScore: 2 })
      .where(eq(results.matchId, corrected.id));
    expect(await markOf(main.pool.id)).toBe(3);
    await rescoreChanged(main.pool.id);
    expect(await savedTable(main.pool.id)).toEqual(sorted(await fullTable(main.pool.id)));
  });

  it('removes a round from the table again when it is unlocked by hand', async () => {
    const { seasonRounds, main } = await setUp();
    await rescoreChanged(main.pool.id);
    const third = seasonRounds[2];
    if (third === undefined) throw new Error('set up');

    await connection.db.update(rounds).set({ lockedAt: null }).where(eq(rounds.id, third.id));
    await rescoreChanged(main.pool.id);

    expect((await savedTable(main.pool.id)).map((r) => r.roundId)).not.toContain(third.id);
    expect(await savedTable(main.pool.id)).toEqual(sorted(await fullTable(main.pool.id)));
  });

  it('is cleared once scored, and a deleted pool takes its mark with it', async () => {
    const { main } = await setUp();
    expect(await markOf(main.pool.id)).toBe(1);
    await rescoreChanged(main.pool.id);
    expect(await markOf(main.pool.id)).toBeNull();

    await connection.db.delete(pools).where(eq(pools.id, main.pool.id));
    expect(await markOf(main.pool.id)).toBeNull();
  });
});

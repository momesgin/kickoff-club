import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { computeStandings } from '@kickoff/core';
import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { migrationsFolder } from './paths.ts';
import { saveImport } from './queries/imports.ts';
import { listPoolMembers } from './queries/manage-members.ts';
import { findPoolSettings } from './queries/pool-settings.ts';
import { loadPoolScoring, saveStandings } from './queries/standings.ts';
import { rounds } from './schema/competitions.ts';
import { results } from './schema/matches.ts';
import { picks } from './schema/picks.ts';
import { poolRules, pools } from './schema/pools.ts';
import { roundStandings } from './schema/standings.ts';
import { createTestDatabase, fixtures } from './testing/index.ts';

import type { DatabaseConnection } from './database.ts';

const kickoff = (number: number) => new Date(Date.UTC(2026, 11, number, 14));

describe('migration 0039: Armin’s EPL counts from Matchweek 20', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const migrate = async () => {
    const file = join(migrationsFolder, '0039_armins_epl_from_matchweek_20.sql');
    await connection.db.execute(sql.raw(await readFile(file, 'utf8')));
  };

  const score = async (poolId: string) => {
    const scoring = await loadPoolScoring(connection.db, poolId);
    if (!scoring) throw new Error('No such pool');
    await saveStandings(connection.db, poolId, computeStandings(scoring));
  };

  const totals = async (poolId: string) =>
    Object.fromEntries(
      (await listPoolMembers(connection.db, poolId)).map((m) => [m.name, m.totalPoints]),
    );

  /**
   * Matchweeks 17 to 20, one match each, the first two locked with a home win. The same player
   * picks Home in every league; each league has a name that isn't on the app too.
   */
  const setUp = async (names: readonly string[]) => {
    const first = await make.round(17);
    const later = await Promise.all(
      [18, 19, 20].map((number) => make.nextRound(first.seasonId, number)),
    );
    const mo = await make.user('Mo');
    for (const round of [first, ...later]) {
      const played = round.number <= 18;
      const match = await make.match({
        roundId: round.id,
        kickoffAt: kickoff(round.number),
        ...(played && { status: 'finished' as const }),
      });
      if (played) {
        await connection.db
          .insert(results)
          .values({ matchId: match.id, homeScore: 2, awayScore: 0 });
        await connection.db.insert(picks).values({
          userId: mo.id,
          matchId: match.id,
          side: 'home',
          sideRevealedAt: kickoff(round.number),
        });
        await connection.db
          .update(rounds)
          .set({ lockedAt: kickoff(round.number) })
          .where(eq(rounds.id, round.id));
      }
    }
    const leagues = [];
    for (const name of names) {
      const pool = await make.pool(first.seasonId, mo.id);
      await connection.db.update(pools).set({ name }).where(eq(pools.id, pool.id));
      await connection.db
        .update(poolRules)
        .set({ startsFromRoundId: first.id })
        .where(eq(poolRules.poolId, pool.id));
      const moIn = await make.membership({ poolId: pool.id, userId: mo.id, startingPoints: 94 });
      const kaveh = await make.membership({
        poolId: pool.id,
        placeholderName: 'Kaveh',
        startingPoints: 93,
      });
      await score(pool.id);
      leagues.push({ id: pool.id, moIn, kaveh });
    }
    return { leagues, last: later.at(-1) };
  };

  const startOf = async (poolId: string) =>
    (await findPoolSettings(connection.db, poolId))?.startsFrom;

  it('moves only that league, and keeps every total', async () => {
    const { leagues } = await setUp(['Armin’s EPL', 'Another league']);
    const [armins, other] = leagues;
    if (!armins || !other) throw new Error('inserted');
    expect(await totals(armins.id)).toEqual({ Mo: 96, Kaveh: 93 });

    await migrate();

    expect(await startOf(armins.id)).toBe(20);
    expect(await totals(armins.id)).toEqual({ Mo: 96, Kaveh: 93 });
    expect(await startOf(other.id)).toBe(17);
    expect(await totals(other.id)).toEqual({ Mo: 96, Kaveh: 93 });
    const rows = await connection.db
      .select({ poolId: roundStandings.poolId })
      .from(roundStandings)
      .where(inArray(roundStandings.poolId, [armins.id, other.id]));
    expect(rows.map((row) => row.poolId)).toEqual(Array.from({ length: 4 }, () => other.id));

    // Running it again, or working the table out again, changes nothing.
    await migrate();
    await score(armins.id);
    expect(await totals(armins.id)).toEqual({ Mo: 96, Kaveh: 93 });
  });

  it('takes a newer table after the move, and counts Matchweek 20 on top of it', async () => {
    const { leagues, last } = await setUp(["Armin's EPL"]);
    const [armins] = leagues;
    if (!armins || !last) throw new Error('inserted');
    await migrate();

    const saved = await saveImport(connection.db, {
      poolId: armins.id,
      players: [
        { player: { membershipId: armins.moIn.id }, points: 101 },
        { player: { membershipId: armins.kaveh.id }, points: 104 },
      ],
      now: kickoff(19),
    });
    expect(saved).toMatchObject({ status: 'saved', totals: false });
    expect(await totals(armins.id)).toEqual({ Mo: 101, Kaveh: 104 });

    const match = await make.match({
      roundId: last.id,
      kickoffAt: kickoff(20),
      status: 'finished',
    });
    await connection.db.insert(results).values({ matchId: match.id, homeScore: 1, awayScore: 0 });
    const [mo] = (await listPoolMembers(connection.db, armins.id)).filter((m) => m.userId);
    if (!mo?.userId) throw new Error('inserted');
    await connection.db
      .insert(picks)
      .values({ userId: mo.userId, matchId: match.id, side: 'home', sideRevealedAt: kickoff(20) });
    await connection.db
      .update(rounds)
      .set({ lockedAt: kickoff(20) })
      .where(eq(rounds.id, last.id));
    await score(armins.id);

    expect(await totals(armins.id)).toEqual({ Mo: 102, Kaveh: 104 });
  });
});

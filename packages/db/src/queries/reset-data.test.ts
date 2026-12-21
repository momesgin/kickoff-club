import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { resetData } from './reset-data.ts';

import type { DatabaseConnection } from '../database.ts';

describe('resetData', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** Me and two test players, a test league, the EPL league and one match with picks. */
  const setUp = async () => {
    const round = await make.round(1);
    const match = await make.match({ roundId: round.id, kickoffAt: new Date('2026-12-19T15:00Z') });
    const me = await make.user('Mo');
    const [ali, kam] = [await make.user('Ali'), await make.user('Kam')];
    const testLeague = await make.pool(round.seasonId, me.id);
    const [epl] = await connection.db
      .insert(pools)
      .values({
        seasonId: round.seasonId,
        name: 'EPL',
        kind: 'competition',
        inviteCode: `epl-${round.id}`,
      })
      .returning();
    if (!epl) throw new Error('no EPL');
    for (const user of [me, ali, kam]) {
      await make.membership({ poolId: testLeague.id, userId: user.id, status: 'active' });
      await make.membership({ poolId: epl.id, userId: user.id, status: 'active' });
      await connection.db.insert(picks).values({
        userId: user.id,
        matchId: match.id,
        side: 'home',
        sideRevealedAt: match.kickoffAt,
      });
    }
    return { me, ali, kam, testLeague, epl, match };
  };

  it('only counts on a dry run', async () => {
    const { me } = await setUp();
    const result = await resetData(connection.db, { keepEmails: [me.email], dryRun: true });

    expect(result).toMatchObject({ status: 'dry-run', leaguesDeleted: 1 });
    expect((await connection.db.select().from(users)).length).toBeGreaterThan(1);
  });

  it('deletes nothing when a kept email has no account', async () => {
    const { me } = await setUp();
    const before = (await connection.db.select().from(users)).length;
    const result = await resetData(connection.db, {
      keepEmails: [me.email, 'typo@example.com'],
      dryRun: false,
    });

    expect(result).toEqual({ status: 'missing-keep', emails: ['typo@example.com'] });
    expect(await connection.db.select().from(users)).toHaveLength(before);
  });

  it('deletes the other accounts and private leagues, and keeps EPL, fixtures and my picks', async () => {
    const { me, epl, match } = await setUp();
    const result = await resetData(connection.db, {
      keepEmails: [` ${me.email.toUpperCase()} `],
      dryRun: false,
    });

    expect(result).toMatchObject({ status: 'done' });
    expect(await connection.db.select({ id: users.id }).from(users)).toEqual([{ id: me.id }]);
    expect(await connection.db.select({ id: pools.id }).from(pools)).toEqual(
      expect.arrayContaining([{ id: epl.id }]),
    );
    expect(
      (await connection.db.select().from(pools)).every((pool) => pool.kind === 'competition'),
    ).toBe(true);
    expect(
      await connection.db
        .select({ userId: memberships.userId })
        .from(memberships)
        .where(eq(memberships.poolId, epl.id)),
    ).toEqual([{ userId: me.id }]);
    expect(await connection.db.select({ userId: picks.userId }).from(picks)).toEqual([
      { userId: me.id },
    ]);
    expect(await connection.db.select().from(matches).where(eq(matches.id, match.id))).toHaveLength(
      1,
    );
  });

  it('needs at least one account to keep', async () => {
    await expect(resetData(connection.db, { keepEmails: [], dryRun: true })).rejects.toThrow(
      'keep',
    );
  });
});

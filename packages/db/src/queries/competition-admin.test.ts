import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { memberships, pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { makeCompetitionAdmin } from './competition-admin.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-21T08:00:00Z');

describe('makeCompetitionAdmin', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const competitionLeague = async () => {
    const round = await make.round(1);
    const [league] = await connection.db
      .insert(pools)
      .values({
        seasonId: round.seasonId,
        name: 'EPL',
        kind: 'competition',
        inviteCode: `epl-${round.id}`,
      })
      .returning();
    if (!league) throw new Error('no league');
    return { league, round };
  };

  const rowOf = async (poolId: string, userId: string) =>
    (
      await connection.db
        .select({ role: memberships.role, status: memberships.status })
        .from(memberships)
        .where(and(eq(memberships.poolId, poolId), eq(memberships.userId, userId)))
    )[0];

  it('makes a player in the league its admin, and keeps a private league as it is', async () => {
    const { league, round } = await competitionLeague();
    const me = await make.user('Mo');
    const friends = await make.pool(round.seasonId, me.id);
    await make.membership({ poolId: league.id, userId: me.id, status: 'active' });
    await make.membership({ poolId: friends.id, userId: me.id, status: 'active' });

    const result = await makeCompetitionAdmin(connection.db, {
      email: ` ${me.email.toUpperCase()} `,
      now,
    });

    expect(result).toMatchObject({ status: 'done', joined: 0 });
    expect(await rowOf(league.id, me.id)).toEqual({ role: 'admin', status: 'active' });
    expect(await rowOf(friends.id, me.id)).toEqual({ role: 'player', status: 'active' });
    const [after] = await connection.db.select().from(pools).where(eq(pools.id, league.id));
    expect(after?.createdBy).toBeNull();
  });

  it('joins the league as its admin when not in it, and changes nothing the second time', async () => {
    const { league } = await competitionLeague();
    const me = await make.user('Mo');

    const first = await makeCompetitionAdmin(connection.db, { email: me.email, now });
    const second = await makeCompetitionAdmin(connection.db, { email: me.email, now });

    expect(first).toMatchObject({ status: 'done' });
    expect(first.status === 'done' && first.joined).toBeGreaterThanOrEqual(1);
    expect(second).toMatchObject({ status: 'done', joined: 0 });
    expect(await rowOf(league.id, me.id)).toEqual({ role: 'admin', status: 'active' });
  });

  it('says so when the email has no account', async () => {
    await competitionLeague();
    expect(await makeCompetitionAdmin(connection.db, { email: 'nobody@example.com', now })).toEqual(
      { status: 'no-user' },
    );
  });
});

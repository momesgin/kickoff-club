import { createPool, schema } from '@kickoff/db';
import { createTestDatabase, fixtures as make } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  ActionError,
  everyonesPicks,
  fixtures,
  myPicks,
  myPools,
  poolRules,
  standings,
} from './index.ts';

import type { ActionContext } from './index.ts';
import type { DatabaseConnection } from '@kickoff/db';

// The MCP server's tests cover each read in full. These check the rule every action shares:
// a person only reaches the pools they are in.
describe('league reads', () => {
  let connection: DatabaseConnection;
  let ana: ActionContext;
  let ben: ActionContext;
  let poolId: string;

  beforeAll(async () => {
    connection = await createTestDatabase();
    const { db } = connection;
    const fixture = make(db);
    const round = await fixture.round(1);
    const anaUser = await fixture.user('Ana');
    const benUser = await fixture.user('Ben');
    const pool = await fixture.pool(round.seasonId, anaUser.id);
    await fixture.membership({ poolId: pool.id, userId: anaUser.id, role: 'admin' });
    poolId = pool.id;
    const now = () => new Date('2026-08-27T12:00:00Z');
    ana = { db, userId: anaUser.id, now };
    ben = { db, userId: benUser.id, now };
  });

  afterAll(async () => {
    await connection.close();
  });

  it('lists only the leagues the person is in', async () => {
    expect(await myPools(ana)).toMatchObject([{ poolId, role: 'admin' }]);
    expect(await myPools(ben)).toEqual([]);
  });

  it('refuses a league the person is not in, with a message they can act on', async () => {
    await expect(fixtures(ben, poolId)).rejects.toThrow(ActionError);
    await expect(fixtures(ben, poolId)).rejects.toThrow('You are not in a league with that id');
  });

  it('refuses a round that does not exist', async () => {
    await expect(fixtures(ana, poolId, 9)).rejects.toThrow(ActionError);
  });

  it('says that rounds before a later start don’t count (#661)', async () => {
    const { db } = connection;
    const fixture = make(db);
    const round = await fixture.round(18);
    await fixture.match({ roundId: round.id, kickoffAt: new Date('2026-08-29T14:00:00Z') });
    const [start] = await db
      .insert(schema.rounds)
      .values({ seasonId: round.seasonId, number: 24 })
      .returning();
    if (!start) throw new Error('round not created');
    await fixture.match({ roundId: start.id, kickoffAt: new Date('2026-10-10T14:00:00Z') });
    const owner = await fixture.user('Dee');
    const now = new Date('2026-08-27T12:00:00Z');
    const pool = await createPool(db, {
      seasonId: round.seasonId,
      name: 'Late starters',
      startFrom: 24,
      adminId: owner.id,
      now,
    });
    if (pool.status !== 'created') throw new Error(pool.status);
    const { poolId: lateId } = pool;
    const dee = { db, userId: owner.id, now: () => now };
    const note = 'Matchweek 18 doesn’t count in this league, which starts with Matchweek 24.';

    expect(await myPools(dee)).toMatchObject([{ startsWith: 'Matchweek 24' }]);
    expect(await poolRules(dee, lateId)).toMatchObject({ seasonStart: 'From Matchweek 24' });
    expect(await fixtures(dee, lateId)).toMatchObject({ round: 'Matchweek 18', note });
    expect((await myPicks(dee, lateId)).note).toContain(note);
    const early = await everyonesPicks(dee, lateId);
    expect(early).toMatchObject({ revealed: false, matches: [] });
    expect(early.note).toContain(note);
    expect(early.note).not.toContain('sealed');
    await expect(standings(dee, lateId, 18)).rejects.toThrow(note);
    expect(await standings(dee, lateId)).toMatchObject({
      note: 'This league starts with Matchweek 24. Its table fills in after that.',
      table: [],
    });

    // From its first round on, it reads like any other league.
    expect(await fixtures(dee, lateId, 24)).not.toHaveProperty('note');
    expect((await everyonesPicks(dee, lateId, 24)).note).toContain('still sealed');
  });

  it('pages the table and everyone’s picks in a league of 200 players (#449)', async () => {
    const { db } = connection;
    const fixture = make(db);
    const round = await fixture.round(1);
    const owner = await fixture.user('Cleo');
    const pool = await fixture.pool(round.seasonId, owner.id);
    const cleo = await fixture.membership({ poolId: pool.id, userId: owner.id, role: 'admin' });
    const match = await fixture.match({
      roundId: round.id,
      kickoffAt: new Date('2026-08-22T14:00:00Z'),
      status: 'finished',
    });
    const others = await db
      .insert(schema.memberships)
      .values(
        Array.from({ length: 199 }, (_, i) => ({
          poolId: pool.id,
          status: 'active' as const,
          placeholderName: `P${String(i + 1).padStart(3, '0')}`,
        })),
      )
      .returning();
    // Cleo is last, on 0 points; P001 to P199 are ranked in order.
    await db.insert(schema.roundStandings).values(
      [...others, cleo].map((member, i) => ({
        poolId: pool.id,
        roundId: round.id,
        membershipId: member.id,
        roundPoints: 199 - i,
        correct: 0,
        wrong: 0,
        missed: 1,
        totalPoints: 199 - i,
        rank: i + 1,
      })),
    );
    await db.insert(schema.picks).values({
      userId: owner.id,
      matchId: match.id,
      side: 'home',
      sideRevealedAt: new Date('2026-08-22T14:00:00Z'),
    });
    const context = { db, userId: owner.id, now: () => new Date('2026-08-27T12:00:00Z') };

    const first = await standings(context, pool.id);
    expect(first).toMatchObject({ totalPlayers: 200, page: 1, pages: 4 });
    expect(first.table).toHaveLength(50);
    expect(first.table[0]).toMatchObject({ rank: 1, name: 'P001', you: false });
    expect(first).toMatchObject({ yourPlace: { rank: 200, points: 0 } });

    const last = await standings(context, pool.id, 1, { limit: 100, page: 9 });
    expect(last).toMatchObject({ page: 2, pages: 2 });
    expect(last.table).toHaveLength(100);
    expect(last.table.at(-1)).toMatchObject({ rank: 200, name: 'Cleo', you: true });

    const capped = await standings(context, pool.id, 1, { limit: 500 });
    expect(capped.table).toHaveLength(100);

    const top = await everyonesPicks(context, pool.id, 1, { limit: 10 });
    expect(top).toMatchObject({ revealed: true, totalPlayers: 200, page: 1, pages: 20 });
    // Cleo is not on the first page, so her pick is not in it.
    expect(top.matches).toEqual([{ match: expect.any(String) as unknown, picks: [] }]);
    const end = await everyonesPicks(context, pool.id, 1, { limit: 10, page: 20 });
    expect(end.matches[0]?.picks).toEqual([{ name: 'Cleo', you: true, side: 'home' }]);
  });
});

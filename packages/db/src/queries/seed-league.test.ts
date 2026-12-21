import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { competitions, rounds, seasons } from '../schema/competitions.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { seedLeague } from './seed-league.ts';

import type { DatabaseConnection } from '../database.ts';
import type { SeedLeagueInput } from './seed-league.ts';

const at = (iso: string) => new Date(iso);
/** Round 2 locked on Saturday; round 3 is still open. */
const now = at('2026-12-13T12:00:00Z');

describe('seedLeague', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A season with rounds 1 and 2 played or locked, round 3 open, and an admin with an account. */
  const setUp = async (): Promise<SeedLeagueInput> => {
    const first = await make.round(1);
    const [second, third] = await connection.db
      .insert(rounds)
      .values([
        { seasonId: first.seasonId, number: 2 },
        { seasonId: first.seasonId, number: 3 },
      ])
      .returning();
    if (!second || !third) throw new Error('rounds not created');
    await make.match({ roundId: first.id, kickoffAt: at('2026-12-06T15:00:00Z') });
    await make.match({ roundId: second.id, kickoffAt: at('2026-12-12T15:00:00Z') });
    await make.match({ roundId: third.id, kickoffAt: at('2026-12-19T15:00:00Z') });
    const [competition] = await connection.db
      .select({ slug: competitions.slug })
      .from(seasons)
      .innerJoin(competitions, eq(competitions.id, seasons.competitionId))
      .where(eq(seasons.id, first.seasonId));
    const admin = await make.user('Mo');
    return {
      competitionSlug: competition?.slug ?? '',
      name: 'Brothers',
      adminEmail: ` ${admin.email.toUpperCase()} `,
      adminStartingPoints: 94,
      players: [
        { name: 'Kaveh', startingPoints: 93 },
        { name: ' Ali A ', startingPoints: 80 },
      ],
      now,
    };
  };

  const membersOf = (poolId: string) =>
    connection.db
      .select({
        userId: memberships.userId,
        placeholderName: memberships.placeholderName,
        role: memberships.role,
        status: memberships.status,
        startingPoints: memberships.startingPoints,
      })
      .from(memberships)
      .where(eq(memberships.poolId, poolId));

  it('creates a Home/Away league from the first open round with everyone’s starting points', async () => {
    const input = await setUp();
    const result = await seedLeague(connection.db, input);

    expect(result).toMatchObject({ status: 'created', firstRound: 3, placeholders: 2 });
    if (result.status !== 'created') return;
    const [rules] = await connection.db
      .select()
      .from(poolRules)
      .where(eq(poolRules.poolId, result.poolId));
    expect(rules).toMatchObject({
      pickStyle: 'home_away',
      pointsPerCorrectPick: 1,
      missedPickPoints: 0,
    });
    const [pool] = await connection.db.select().from(pools).where(eq(pools.id, result.poolId));
    expect(pool).toMatchObject({ name: 'Brothers', kind: 'private' });
    const members = await membersOf(result.poolId);
    expect(members).toHaveLength(3);
    expect(members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role: 'admin', status: 'active', startingPoints: 94 }),
        {
          userId: null,
          placeholderName: 'Kaveh',
          role: 'player',
          status: 'active',
          startingPoints: 93,
        },
        {
          userId: null,
          placeholderName: 'Ali A',
          role: 'player',
          status: 'active',
          startingPoints: 80,
        },
      ]),
    );
  });

  it('changes nothing when run twice', async () => {
    const input = await setUp();
    const first = await seedLeague(connection.db, input);
    const second = await seedLeague(connection.db, {
      ...input,
      players: [...input.players, { name: 'Majid', startingPoints: 80 }],
    });

    if (first.status !== 'created') throw new Error('not created');
    expect(second).toEqual({ status: 'exists', poolId: first.poolId });
    expect(await membersOf(first.poolId)).toHaveLength(3);
  });

  it('creates nothing when the admin has no account', async () => {
    const input = await setUp();
    const result = await seedLeague(connection.db, { ...input, adminEmail: 'nobody@example.com' });

    expect(result).toEqual({ status: 'no-admin' });
  });

  it('refuses names that appear twice and points that are not whole numbers', async () => {
    const input = await setUp();

    await expect(
      seedLeague(connection.db, {
        ...input,
        players: [
          { name: 'Kaveh', startingPoints: 1 },
          { name: 'kaveh', startingPoints: 2 },
        ],
      }),
    ).rejects.toThrow('twice');
    await expect(seedLeague(connection.db, { ...input, adminStartingPoints: -1 })).rejects.toThrow(
      'whole numbers',
    );
  });
});

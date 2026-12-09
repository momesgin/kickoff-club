import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { competitions, seasons } from '../schema/competitions.ts';
import { memberships, poolRules } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { seedPool } from './seed-pool.ts';

import type { DatabaseConnection } from '../database.ts';
import type { SeedPoolInput } from './seed-pool.ts';

const now = new Date('2026-12-09T12:00:00Z');

describe('seedPool', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  let run = 0;
  /** A league in its own competition, so tests don't see each other's pools. */
  const league = async (): Promise<SeedPoolInput> => {
    run += 1;
    const round = await make.round();
    const [competition] = await connection.db
      .select({ slug: competitions.slug })
      .from(competitions)
      .innerJoin(seasons, eq(seasons.competitionId, competitions.id))
      .where(eq(seasons.id, round.seasonId));
    return {
      competitionSlug: competition?.slug ?? '',
      poolName: 'Thursday Picks',
      rules: { pickStyle: 'home_away', pointsPerCorrectPick: 1, missedPickPoints: 0 },
      admin: { name: 'Sam', email: `sam${String(run)}@example.com` },
      players: [
        { name: 'Ali', email: ` Ali${String(run)}@Example.com ` },
        { name: 'Kam', email: `kam${String(run)}@example.com` },
      ],
      now,
    };
  };

  const membersOf = (poolId: string) =>
    connection.db
      .select({ email: users.email, role: memberships.role, status: memberships.status })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.poolId, poolId));

  it('creates the pool with its rules, the admin and the players', async () => {
    const input = await league();
    const result = await seedPool(connection.db, input);

    expect(result).toMatchObject({ poolCreated: true });
    expect(result.usersCreated).toHaveLength(3);
    expect(result.inviteCode).toMatch(/^[\w-]{22}$/);
    const [rules] = await connection.db
      .select()
      .from(poolRules)
      .where(eq(poolRules.poolId, result.poolId));
    expect(rules).toMatchObject({ pickStyle: 'home_away', pointsPerCorrectPick: 1 });
    expect(await membersOf(result.poolId)).toEqual(
      expect.arrayContaining([
        { email: `sam${String(run)}@example.com`, role: 'admin', status: 'active' },
        { email: `ali${String(run)}@example.com`, role: 'player', status: 'active' },
        { email: `kam${String(run)}@example.com`, role: 'player', status: 'active' },
      ]),
    );
  });

  it('changes nothing when run twice', async () => {
    const input = await league();
    const first = await seedPool(connection.db, input);
    const second = await seedPool(connection.db, input);

    expect(second).toEqual({
      poolId: first.poolId,
      inviteCode: first.inviteCode,
      poolCreated: false,
      usersCreated: [],
      membersAdded: [],
    });
    expect(await membersOf(first.poolId)).toHaveLength(3);
  });

  it('adds a late player on a re-run and keeps names people chose', async () => {
    const input = await league();
    const first = await seedPool(connection.db, input);
    const sam = input.admin.email;
    await connection.db.update(users).set({ name: 'Samira' }).where(eq(users.email, sam));

    const late = { name: 'Sal', email: `sal${String(run)}@example.com` };
    const second = await seedPool(connection.db, {
      ...input,
      admin: { ...input.admin, name: 'Sam again' },
      players: [...input.players, late],
    });

    expect(second.membersAdded).toEqual([late.email]);
    expect(await membersOf(first.poolId)).toHaveLength(4);
    const [admin] = await connection.db.select().from(users).where(eq(users.email, sam));
    expect(admin?.name).toBe('Samira');
  });

  it('joins someone who already has an account without making a second one', async () => {
    const input = await league();
    const existing = await make.user('Already here');

    const result = await seedPool(connection.db, {
      ...input,
      players: [{ name: 'Someone', email: existing.email }],
    });

    expect(result.usersCreated).not.toContain(existing.email);
    expect(result.membersAdded).toContain(existing.email);
  });

  it('refuses a list with the same email twice, and writes nothing', async () => {
    const input = await league();

    await expect(
      seedPool(connection.db, { ...input, players: [...input.players, input.admin] }),
    ).rejects.toThrow('same email appears twice');
    const written = await connection.db
      .select()
      .from(users)
      .where(eq(users.email, input.admin.email));
    expect(written).toEqual([]);
  });

  it('asks for the fixtures sync when the competition has no season yet', async () => {
    const input = await league();

    await expect(
      seedPool(connection.db, { ...input, competitionSlug: 'no-such-league' }),
    ).rejects.toThrow('Run the fixtures sync first');
  });
});

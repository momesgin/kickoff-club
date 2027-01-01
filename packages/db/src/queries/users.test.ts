import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { sessions } from '../schema/auth.ts';
import { picks } from '../schema/picks.ts';
import { memberships, pools } from '../schema/pools.ts';
import { requestLimits } from '../schema/request-limits.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  completeOnboarding,
  deleteAccount,
  deleteAccountByEmail,
  findProfile,
  renameUser,
  setTimeZone,
  updateEmailPreferences,
} from './users.ts';

import type { DatabaseConnection } from '../database.ts';

describe('completeOnboarding', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('saves the name and time zone and marks the person as onboarded', async () => {
    const user = await make.user('mo');
    const now = new Date('2026-12-09T12:00:00Z');

    await completeOnboarding(connection.db, {
      userId: user.id,
      name: 'Mo',
      timeZone: 'Europe/London',
      now,
    });

    const [saved] = await connection.db.select().from(users).where(eq(users.id, user.id));
    expect(saved).toMatchObject({ name: 'Mo', timeZone: 'Europe/London', onboardedAt: now });
  });

  it('is refused by the database for a name over 30 characters', async () => {
    const user = await make.user();

    await expect(
      completeOnboarding(connection.db, {
        userId: user.id,
        name: 'x'.repeat(31),
        timeZone: 'UTC',
        now: new Date(),
      }),
    ).rejects.toThrow();
  });
});

describe('profile settings', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;
  const now = new Date('2026-12-09T12:00:00Z');

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  it('starts with a reminder two hours before and the other emails off (#715)', async () => {
    const user = await make.user('Sam');

    await expect(findProfile(connection.db, user.id)).resolves.toMatchObject({
      name: 'Sam',
      timeZone: 'UTC',
      receiptEmails: false,
      reminder: 'two_hours',
      reminderTime: null,
      revealAlerts: false,
    });
  });

  it('saves only the email settings it is given', async () => {
    const user = await make.user();

    await updateEmailPreferences(connection.db, {
      userId: user.id,
      changes: { receiptEmails: true, reminder: 'day_before' },
      now,
    });
    await updateEmailPreferences(connection.db, { userId: user.id, changes: {}, now });

    await expect(findProfile(connection.db, user.id)).resolves.toMatchObject({
      receiptEmails: true,
      reminder: 'day_before',
      revealAlerts: false,
    });
  });

  it('saves a custom reminder time, and the database refuses a badly written one (#146)', async () => {
    const user = await make.user();

    await updateEmailPreferences(connection.db, {
      userId: user.id,
      changes: { reminder: 'custom', reminderTime: '18:30' },
      now,
    });
    await expect(findProfile(connection.db, user.id)).resolves.toMatchObject({
      reminder: 'custom',
      reminderTime: '18:30',
    });

    await expect(
      updateEmailPreferences(connection.db, {
        userId: user.id,
        changes: { reminderTime: '6pm' },
        now,
      }),
    ).rejects.toThrow();
  });

  it('renames and moves time zone', async () => {
    const user = await make.user();

    await renameUser(connection.db, { userId: user.id, name: 'Sam P', now });
    await setTimeZone(connection.db, { userId: user.id, timeZone: 'America/Vancouver', now });

    await expect(findProfile(connection.db, user.id)).resolves.toMatchObject({
      name: 'Sam P',
      timeZone: 'America/Vancouver',
    });
    await expect(
      renameUser(connection.db, { userId: user.id, name: 'x'.repeat(31), now }),
    ).rejects.toThrow();
  });

  it('finds nobody for an unknown id', async () => {
    await expect(
      findProfile(connection.db, '00000000-0000-4000-8000-000000000000'),
    ).resolves.toBeNull();
  });
});

describe('deleteAccount', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const exists = async (userId: string) =>
    (await connection.db.select().from(users).where(eq(users.id, userId))).length === 1;

  it('deletes the person, their memberships, picks, sessions and counters', async () => {
    const round = await make.round();
    const owner = await make.user();
    const player = await make.user();
    const pool = await make.pool(round.seasonId, player.id);
    await make.membership({ poolId: pool.id, userId: owner.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: player.id });
    const match = await make.match({ roundId: round.id, kickoffAt: new Date('2026-12-12T15:00Z') });
    await connection.db.insert(picks).values({
      userId: player.id,
      matchId: match.id,
      sideCiphertext: 'sealed',
      sideDrandRound: 1,
    });
    await connection.db.insert(sessions).values({
      userId: player.id,
      token: `token-${player.id}`,
      expiresAt: new Date('2027-01-01T00:00Z'),
    });
    await connection.db
      .insert(requestLimits)
      .values({ key: `submit-picks:${player.id}`, windowStart: new Date(), count: 1 });

    await expect(deleteAccount(connection.db, player.id)).resolves.toEqual({ deleted: true });

    expect(await exists(player.id)).toBe(false);
    expect(await exists(owner.id)).toBe(true);
    const left = await connection.db
      .select()
      .from(memberships)
      .where(eq(memberships.poolId, pool.id));
    expect(left.map((row) => row.userId)).toEqual([owner.id]);
    expect(await connection.db.select().from(picks).where(eq(picks.matchId, match.id))).toEqual([]);
    expect(
      await connection.db.select().from(sessions).where(eq(sessions.userId, player.id)),
    ).toEqual([]);
    expect(
      await connection.db
        .select()
        .from(requestLimits)
        .where(eq(requestLimits.key, `submit-picks:${player.id}`)),
    ).toEqual([]);
    // The pool they created stays for everyone else.
    const [kept] = await connection.db.select().from(pools).where(eq(pools.id, pool.id));
    expect(kept?.createdBy).toBeNull();
  });

  it('refuses while the person is the only admin of a pool with other players', async () => {
    const round = await make.round();
    const admin = await make.user();
    const pool = await make.pool(round.seasonId, admin.id);
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    await make.membership({ poolId: pool.id, userId: (await make.user()).id });

    await expect(deleteAccount(connection.db, admin.id)).resolves.toEqual({
      deleted: false,
      soleAdminOf: ['Friday Five-a-side'],
    });
    expect(await exists(admin.id)).toBe(true);
  });

  it('lets an admin go when another admin stays, or nobody else is left', async () => {
    const round = await make.round();
    const first = await make.user();
    const second = await make.user();
    const shared = await make.pool(round.seasonId, first.id);
    await make.membership({ poolId: shared.id, userId: first.id, role: 'admin' });
    await make.membership({ poolId: shared.id, userId: second.id, role: 'admin' });
    const alone = await make.pool(round.seasonId, first.id);
    await make.membership({ poolId: alone.id, userId: first.id, role: 'admin' });
    await make.membership({ poolId: alone.id, placeholderName: 'Imported Ira' });

    await expect(deleteAccount(connection.db, first.id)).resolves.toEqual({ deleted: true });
  });

  describe('by email (#642)', () => {
    const setUp = async () => {
      const round = await make.round();
      const admin = await make.user('Alex');
      const player = await make.user('Sam');
      const pool = await make.pool(round.seasonId, admin.id);
      await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
      await make.membership({ poolId: pool.id, userId: player.id });
      const match = await make.match({
        roundId: round.id,
        kickoffAt: new Date('2026-12-12T15:00Z'),
      });
      await connection.db.insert(picks).values({
        userId: player.id,
        matchId: match.id,
        sideCiphertext: 'sealed',
        sideDrandRound: 1,
      });
      const account = {
        email: player.email,
        name: 'Sam',
        leagues: ['Friday Five-a-side'],
        matchesPicked: 1,
      };
      return { admin, player, account };
    };

    it('only says what would go in a dry run, without the picks themselves', async () => {
      const { player, account } = await setUp();

      await expect(
        deleteAccountByEmail(connection.db, { email: player.email, dryRun: true }),
      ).resolves.toEqual({ status: 'dry-run', account });
      expect(await exists(player.id)).toBe(true);
    });

    it('deletes that account and no other, in any letter case', async () => {
      const { admin, player, account } = await setUp();

      await expect(
        deleteAccountByEmail(connection.db, {
          email: ` ${player.email.toUpperCase()} `,
          dryRun: false,
        }),
      ).resolves.toEqual({ status: 'deleted', account });
      expect(await exists(player.id)).toBe(false);
      expect(await exists(admin.id)).toBe(true);
    });

    it.each([true, false])(
      'names the league of an only admin and deletes nothing (dry run: %s)',
      async (dryRun) => {
        const { admin } = await setUp();

        await expect(
          deleteAccountByEmail(connection.db, { email: admin.email, dryRun }),
        ).resolves.toMatchObject({ status: 'sole-admin', soleAdminOf: ['Friday Five-a-side'] });
        expect(await exists(admin.id)).toBe(true);
      },
    );

    it('finds no account for an unknown address', async () => {
      const before = await connection.db.$count(users);

      await expect(
        deleteAccountByEmail(connection.db, { email: 'Nobody@example.com', dryRun: false }),
      ).resolves.toEqual({ status: 'not-found', email: 'nobody@example.com' });
      expect(await connection.db.$count(users)).toBe(before);
    });
  });
});

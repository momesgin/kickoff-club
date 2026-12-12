import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { accounts, sessions } from '../schema/auth.ts';
import { picks } from '../schema/picks.ts';
import { memberships, pools } from '../schema/pools.ts';
import { requestLimits } from '../schema/request-limits.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  completeOnboarding,
  deleteAccount,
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

  it('starts with every email on and a reminder two hours before', async () => {
    const user = await make.user('Sam');

    await expect(findProfile(connection.db, user.id)).resolves.toMatchObject({
      name: 'Sam',
      timeZone: 'UTC',
      receiptEmails: true,
      reminder: 'two_hours',
      reminderTime: null,
      revealAlerts: true,
      weeklyRecap: true,
      signInProviders: [],
    });
  });

  it('saves only the email settings it is given', async () => {
    const user = await make.user();

    await updateEmailPreferences(connection.db, {
      userId: user.id,
      changes: { receiptEmails: false, reminder: 'day_before' },
      now,
    });
    await updateEmailPreferences(connection.db, { userId: user.id, changes: {}, now });

    await expect(findProfile(connection.db, user.id)).resolves.toMatchObject({
      receiptEmails: false,
      reminder: 'day_before',
      revealAlerts: true,
      weeklyRecap: true,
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

  it('lists how the person signs in', async () => {
    const user = await make.user();
    await connection.db
      .insert(accounts)
      .values({ userId: user.id, accountId: `google-${user.id}`, providerId: 'google' });

    await expect(findProfile(connection.db, user.id)).resolves.toMatchObject({
      signInProviders: ['google'],
    });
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
    const membership = await make.membership({ poolId: pool.id, userId: player.id });
    const match = await make.match({ roundId: round.id, kickoffAt: new Date('2026-12-12T15:00Z') });
    await connection.db.insert(picks).values({
      membershipId: membership.id,
      matchId: match.id,
      ciphertext: 'sealed',
      drandRound: 1,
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
});

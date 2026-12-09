import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { completeOnboarding, setReceiptEmails } from './users.ts';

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

describe('setReceiptEmails', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const receiptEmails = async (userId: string) =>
    (await connection.db.select().from(users).where(eq(users.id, userId)))[0]?.receiptEmails;

  it('sends receipts by default, and turns them off and on again', async () => {
    const user = await make.user();
    expect(await receiptEmails(user.id)).toBe(true);

    const now = new Date('2026-12-09T12:00:00Z');
    await setReceiptEmails(connection.db, { userId: user.id, enabled: false, now });
    expect(await receiptEmails(user.id)).toBe(false);

    await setReceiptEmails(connection.db, { userId: user.id, enabled: true, now });
    expect(await receiptEmails(user.id)).toBe(true);
  });
});

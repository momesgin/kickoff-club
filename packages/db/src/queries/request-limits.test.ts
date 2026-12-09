import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase } from '../testing/index.ts';
import { consumeRequestLimit } from './request-limits.ts';

import type { DatabaseConnection } from '../database.ts';

describe('consumeRequestLimit', () => {
  let connection: DatabaseConnection;

  beforeAll(async () => {
    connection = await createTestDatabase();
  });

  afterAll(async () => {
    await connection.close();
  });

  const limit = { limit: 3, windowMs: 60_000 };
  const at = (seconds: number) => new Date(Date.UTC(2026, 11, 12, 12, 0, seconds));

  it('allows requests up to the limit, then refuses until the window passes', async () => {
    const hit = (seconds: number) =>
      consumeRequestLimit(connection.db, 'submit:a', limit, at(seconds));

    expect([await hit(0), await hit(10), await hit(20), await hit(30)]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(await hit(59)).toBe(false);
    expect(await hit(60)).toBe(true);
  });

  it('counts each key on its own', async () => {
    const hit = (key: string) =>
      consumeRequestLimit(connection.db, key, { limit: 1, windowMs: 60_000 }, at(0));

    expect(await hit('submit:b')).toBe(true);
    expect(await hit('submit:c')).toBe(true);
    expect(await hit('submit:b')).toBe(false);
  });
});

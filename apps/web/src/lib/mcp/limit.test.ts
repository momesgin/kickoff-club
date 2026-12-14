// @vitest-environment node
import { createTestDatabase } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { limitMcpCall, MCP_LIMIT } from './limit.ts';

import type { DatabaseConnection } from '@kickoff/db';

describe('limitMcpCall', () => {
  let connection: DatabaseConnection;
  const now = new Date('2026-12-14T09:00:00Z');

  beforeAll(async () => {
    connection = await createTestDatabase();
  });

  afterAll(async () => {
    await connection.close();
  });

  const callMany = async (
    caller: { userId: string; clientId?: string },
    times: number,
    at = now,
  ) => {
    const results: (Response | null)[] = [];
    for (let i = 0; i < times; i++) results.push(await limitMcpCall(connection.db, caller, at));
    return results;
  };

  it('allows 30 calls a minute per person and app, then answers 429 with Retry-After', async () => {
    const results = await callMany({ userId: 'ana', clientId: 'claude' }, MCP_LIMIT.limit + 1);
    expect(results.slice(0, MCP_LIMIT.limit).every((result) => result === null)).toBe(true);

    const limited = results.at(-1);
    expect(limited?.status).toBe(429);
    expect(limited?.headers.get('retry-after')).toBe('60');
    expect(await limited?.json()).toMatchObject({ error: { code: -32000 } });
  });

  it('counts each app, each person and the site sign-in separately', async () => {
    expect(await limitMcpCall(connection.db, { userId: 'ana', clientId: 'other' }, now)).toBeNull();
    expect(
      await limitMcpCall(connection.db, { userId: 'ben', clientId: 'claude' }, now),
    ).toBeNull();
    expect(await limitMcpCall(connection.db, { userId: 'ana' }, now)).toBeNull();
  });

  it('starts counting again once the minute has passed', async () => {
    const later = new Date(now.getTime() + MCP_LIMIT.windowMs);
    expect(
      await limitMcpCall(connection.db, { userId: 'ana', clientId: 'claude' }, later),
    ).toBeNull();
  });
});

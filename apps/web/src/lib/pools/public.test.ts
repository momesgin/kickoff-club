// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

import { joinPublic } from './public.ts';

const db = vi.hoisted(() => ({
  consumeRequestLimit: vi.fn(),
  joinPublicPool: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@kickoff/db', () => db);
vi.mock('../db.ts', () => ({ database: () => ({ db: {} }) }));
vi.mock('next/headers', () => ({ cookies: vi.fn() }));

const now = new Date('2026-12-21T12:00:00Z');

describe('joinPublic', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('joins the league, counting against the join limit (#529)', async () => {
    db.consumeRequestLimit.mockResolvedValue(true);
    db.joinPublicPool.mockResolvedValue({ status: 'joined', poolId: 'p1' });

    expect(await joinPublic('p1', 'u-mo', now)).toEqual({ status: 'joined', poolId: 'p1' });
    expect(db.consumeRequestLimit).toHaveBeenCalledWith({}, 'join:u-mo', expect.anything(), now);
    expect(db.joinPublicPool).toHaveBeenCalledWith({}, { poolId: 'p1', userId: 'u-mo', now });
  });

  it('stops before joining once the limit is used up', async () => {
    db.consumeRequestLimit.mockResolvedValue(false);

    expect(await joinPublic('p1', 'u-mo', now)).toEqual({ status: 'rate-limited' });
    expect(db.joinPublicPool).not.toHaveBeenCalled();
  });
});

import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { resultCorrections } from '../schema/corrections.ts';
import { results } from '../schema/matches.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  applyCorrection,
  listPoolCorrections,
  removeCorrection,
  saveCorrection,
} from './corrections.ts';
import { loadPoolScoring } from './standings.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-12T18:00:00Z');

describe('result corrections (#44)', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** Two pools on one season; round 1 is locked and its match finished 1–1 in the feed. */
  const setUp = async () => {
    const { db } = connection;
    const round = await make.round(1);
    await db
      .update(rounds)
      .set({ lockedAt: new Date('2026-12-12T12:30:00Z') })
      .where(eq(rounds.id, round.id));
    const [later] = await db
      .insert(rounds)
      .values({ seasonId: round.seasonId, number: 2 })
      .returning();
    if (!later) throw new Error('round 2 not created');
    const admin = await make.user('Mo');
    const pool = await make.pool(round.seasonId, admin.id);
    const other = await make.pool(round.seasonId, admin.id);
    for (const p of [pool, other]) {
      await make.membership({ poolId: p.id, userId: admin.id, role: 'admin' });
    }
    const match = await make.match({
      roundId: round.id,
      kickoffAt: new Date('2026-12-12T12:30:00Z'),
      status: 'finished',
    });
    await db.insert(results).values({ matchId: match.id, homeScore: 1, awayScore: 1 });
    const open = await make.match({
      roundId: later.id,
      kickoffAt: new Date('2026-12-19T15:00:00Z'),
    });
    return { admin, pool, other, match, open };
  };

  const input = (poolId: string, matchId: string, correctedBy: string) => ({
    poolId,
    matchId,
    kind: 'score' as const,
    homeScore: 2,
    awayScore: 1,
    reason: 'Feed stuck at 1–1. BBC shows 2–1.',
    correctedBy,
    now,
  });

  it('saves a corrected score for one pool, keeps what the feed said, and scores with it', async () => {
    const { db } = connection;
    const { admin, pool, other, match } = await setUp();
    expect(await saveCorrection(db, input(pool.id, match.id, admin.id))).toBe(true);

    expect(await listPoolCorrections(db, pool.id)).toEqual([
      {
        matchId: match.id,
        kind: 'score',
        homeScore: 2,
        awayScore: 1,
        reason: 'Feed stuck at 1–1. BBC shows 2–1.',
        feedScore: '1–1',
        correctedByName: 'Mo',
        createdAt: now,
      },
    ]);
    const scored = await loadPoolScoring(db, pool.id);
    expect(scored?.rounds[0]?.matches).toEqual([
      { id: match.id, status: 'finished', score: { home: 2, away: 1 } },
    ]);
    // The other pool still sees the feed.
    const untouched = await loadPoolScoring(db, other.id);
    expect(untouched?.rounds[0]?.matches).toEqual([
      { id: match.id, status: 'finished', score: { home: 1, away: 1 } },
    ]);
  });

  it('marks a match void or postponed, replacing an earlier correction', async () => {
    const { db } = connection;
    const { admin, pool, match } = await setUp();
    await saveCorrection(db, input(pool.id, match.id, admin.id));
    await saveCorrection(db, {
      ...input(pool.id, match.id, admin.id),
      kind: 'void',
      reason: 'Abandoned at half time.',
    });
    expect((await loadPoolScoring(db, pool.id))?.rounds[0]?.matches).toEqual([
      { id: match.id, status: 'cancelled' },
    ]);
    expect(await listPoolCorrections(db, pool.id)).toMatchObject([
      { kind: 'void', homeScore: null, awayScore: null },
    ]);
  });

  it('goes back to the feed when the correction is removed', async () => {
    const { db } = connection;
    const { admin, pool, match } = await setUp();
    await saveCorrection(db, input(pool.id, match.id, admin.id));
    expect(await removeCorrection(db, pool.id, match.id)).toBe(true);
    expect(await removeCorrection(db, pool.id, match.id)).toBe(false);
    expect((await loadPoolScoring(db, pool.id))?.rounds[0]?.matches).toEqual([
      { id: match.id, status: 'finished', score: { home: 1, away: 1 } },
    ]);
  });

  it('only corrects a match of the pool’s season that has kicked off in a locked round', async () => {
    const { db } = connection;
    const { admin, pool, match, open } = await setUp();
    const { match: elsewhere } = await setUp();
    expect(await saveCorrection(db, input(pool.id, open.id, admin.id))).toBe(false);
    expect(
      await saveCorrection(db, {
        ...input(pool.id, match.id, admin.id),
        now: new Date('2026-12-12T12:00:00Z'),
      }),
    ).toBe(false);
    // A pool made by setUp is on its own season, so the other season's match is out of reach.
    expect(await saveCorrection(db, input(pool.id, elsewhere.id, admin.id))).toBe(false);
    expect(await listPoolCorrections(db, pool.id)).toEqual([]);
  });

  it('holds the score and reason to the rules in the database too', async () => {
    const { db } = connection;
    const { admin, pool, match } = await setUp();
    const row = { poolId: pool.id, matchId: match.id, correctedBy: admin.id, reason: 'x' };
    await expect(
      db.insert(resultCorrections).values({ ...row, kind: 'score', homeScore: null, awayScore: 1 }),
    ).rejects.toThrow();
    await expect(
      db.insert(resultCorrections).values({ ...row, kind: 'void', homeScore: 1, awayScore: 1 }),
    ).rejects.toThrow();
    await expect(
      db.insert(resultCorrections).values({ ...row, kind: 'void', reason: '' }),
    ).rejects.toThrow();
  });

  it('applies a correction to a match as scoring sees it', () => {
    const feed = { id: 'm', status: 'finished' as const, score: { home: 1, away: 1 } };
    expect(applyCorrection(feed, undefined)).toBe(feed);
    expect(applyCorrection(feed, { kind: 'postponed', homeScore: null, awayScore: null })).toEqual({
      id: 'm',
      status: 'postponed',
    });
    expect(
      applyCorrection(
        { id: 'm', status: 'live' as const },
        { kind: 'score', homeScore: 0, awayScore: 3 },
      ),
    ).toEqual({ id: 'm', status: 'finished', score: { home: 0, away: 3 } });
  });
});

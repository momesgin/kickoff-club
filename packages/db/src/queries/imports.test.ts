import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { importReadings } from '../schema/imports.ts';
import { matches, results } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { memberships } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  deleteImportReading,
  findImportReading,
  findReadingByFingerprint,
  listImportReadings,
  loadImportContext,
  monthlyAiSpend,
  reserveAiSpend,
  saveImport,
  saveImportReading,
  settleAiSpend,
} from './imports.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');
const caps = { perPool: 1000, total: 1500 };

describe('import queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const newPool = async () => {
    const round = await make.round();
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    return { pool, admin };
  };

  it('holds spend to the pool and total caps, per calendar month', async () => {
    const { db } = connection;
    const { pool } = await newPool();
    const { pool: other } = await newPool();
    const reserve = (poolId: string, upTo: number, at = now) =>
      reserveAiSpend(db, { poolId, purpose: 'test', upTo, caps, now: at });

    const first = await reserve(pool.id, 600);
    expect(first.status).toBe('reserved');
    expect(await reserve(pool.id, 600)).toEqual({ status: 'over-cap', cap: 'pool' });

    // Settling lowers the reservation to what the call cost, which frees room.
    if (first.status !== 'reserved') throw new Error('expected a reservation');
    await settleAiSpend(db, first.id, 100);
    // Settling never raises it.
    await settleAiSpend(db, first.id, 5000);
    expect(await monthlyAiSpend(db, pool.id, now)).toEqual({ pool: 100, total: 100 });
    expect((await reserve(pool.id, 600)).status).toBe('reserved');

    // 700 spent in all: another pool can't take 900 more.
    expect(await reserve(other.id, 900)).toEqual({ status: 'over-cap', cap: 'total' });
    expect(await monthlyAiSpend(db, other.id, now)).toEqual({ pool: 0, total: 700 });

    // A new month starts from nothing.
    const january = new Date('2027-01-01T00:00:00Z');
    expect((await reserve(other.id, 900, january)).status).toBe('reserved');
  });

  it('saves a reading once per image and keeps it to its pool', async () => {
    const { db } = connection;
    const { pool, admin } = await newPool();
    const { pool: other } = await newPool();
    const input = {
      poolId: pool.id,
      uploadedBy: admin.id,
      fingerprint: 'abc',
      reading: { kind: 'standings' },
      model: 'claude-haiku-5-5',
    };

    const id = await saveImportReading(db, input);
    expect(await saveImportReading(db, { ...input, reading: { kind: 'other' } })).toBe(id);
    expect(await findReadingByFingerprint(db, pool.id, 'abc')).toBe(id);
    expect(await findReadingByFingerprint(db, other.id, 'abc')).toBeNull();

    const second = await saveImportReading(db, { ...input, fingerprint: 'def' });
    const listed = await listImportReadings(db, pool.id);
    expect(listed.map((row) => row.id)).toEqual([id, second]);
    expect(listed[0]?.reading).toEqual({ kind: 'standings' });

    expect(await findImportReading(db, other.id, id)).toBeNull();
    expect(await deleteImportReading(db, other.id, id)).toBe(false);
    expect(await deleteImportReading(db, pool.id, id)).toBe(true);
    expect(await findImportReading(db, pool.id, id)).toBeNull();
  });

  const seasonWithTwoRounds = async () => {
    const { db } = connection;
    const first = await make.round(1);
    await db.update(rounds).set({ lockedAt: now }).where(eq(rounds.id, first.id));
    const [second] = await db
      .insert(rounds)
      .values({ seasonId: first.seasonId, number: 2 })
      .returning();
    if (!second) throw new Error('round 2 not created');
    const kickoffAt = new Date('2026-08-16T14:00:00Z');
    const home = await make.team({ name: 'Arsenal FC', shortName: 'Arsenal', code: 'ARS' });
    const away = await make.team({ name: 'Chelsea FC', shortName: 'Chelsea', code: 'CHE' });
    const played = await make.match({
      roundId: first.id,
      kickoffAt,
      homeTeamId: home.id,
      awayTeamId: away.id,
    });
    const open = await make.match({
      roundId: second.id,
      kickoffAt,
      homeTeamId: away.id,
      awayTeamId: home.id,
    });
    const admin = await make.user('Robin');
    const pool = await make.pool(first.seasonId, admin.id);
    const you = await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    const imported = await make.membership({ poolId: pool.id, placeholderName: 'Kim' });
    return { admin, pool, played, open, you, imported, home, away };
  };

  it('loads the season’s fixtures, the players and which rounds can take imported picks', async () => {
    const { pool, played, you, imported, home } = await seasonWithTwoRounds();
    const context = await loadImportContext(connection.db, pool.id);
    expect(context?.importable).toEqual([1]);
    expect(context?.firstRound).toBe(1);
    expect(context?.matches).toContainEqual({
      id: played.id,
      roundNumber: 1,
      homeTeamId: home.id,
      awayTeamId: played.awayTeamId,
      outcome: null,
    });
    expect(context?.teams).toHaveLength(2);
    expect(context?.teams).toContainEqual({
      id: home.id,
      name: 'Arsenal FC',
      shortName: 'Arsenal',
      code: 'ARS',
    });
    expect(context?.players).toEqual(
      expect.arrayContaining([
        { membershipId: you.id, name: 'Robin' },
        { membershipId: imported.id, name: 'Kim' },
      ]),
    );
  });

  it('gives a match its winner only once it is finished (#129)', async () => {
    const { db } = connection;
    const { pool, played, open } = await seasonWithTwoRounds();
    await db.insert(results).values([
      { matchId: played.id, homeScore: 2, awayScore: 1 },
      { matchId: open.id, homeScore: 0, awayScore: 1 },
    ]);
    // Only the first match is over; the second is still being played.
    await db.update(matches).set({ status: 'finished' }).where(eq(matches.id, played.id));
    await db.update(matches).set({ status: 'live' }).where(eq(matches.id, open.id));
    const context = await loadImportContext(db, pool.id);
    const outcome = (id: string) => context?.matches.find((match) => match.id === id)?.outcome;
    expect(outcome(played.id)).toBe('home');
    expect(outcome(open.id)).toBeNull();
  });

  it('saves picks and new players, and only what the pool may take', async () => {
    const { db } = connection;
    const { admin, pool, played, open, you, imported } = await seasonWithTwoRounds();
    const { you: stranger } = await seasonWithTwoRounds();
    // The admin already picked this match in the app: the import leaves it alone.
    await db.insert(picks).values({
      membershipId: you.id,
      matchId: played.id,
      side: 'away',
      revealedAt: now,
    });
    await saveImportReading(db, {
      poolId: pool.id,
      uploadedBy: admin.id,
      fingerprint: 'x',
      reading: {},
      model: 'm',
    });

    const result = await saveImport(db, {
      poolId: pool.id,
      now,
      picks: [
        { player: { membershipId: you.id }, matchId: played.id, side: 'home' },
        { player: { membershipId: imported.id }, matchId: played.id, side: 'draw' },
        { player: { newName: '  Sal Toosi ' }, matchId: played.id, side: 'away' },
        // Not allowed: an open round, another pool's member, another season's match.
        { player: { membershipId: imported.id }, matchId: open.id, side: 'home' },
        { player: { membershipId: stranger.id }, matchId: played.id, side: 'home' },
        { player: { newName: 'Lee' }, matchId: open.id, side: 'home' },
      ],
    });
    expect(result).toEqual({ saved: 2, kept: 1, playersAdded: 1 });

    const rows = await db
      .select({
        membershipId: picks.membershipId,
        matchId: picks.matchId,
        side: picks.side,
        source: picks.source,
        ciphertext: picks.ciphertext,
      })
      .from(picks)
      .innerJoin(memberships, eq(memberships.id, picks.membershipId))
      .where(eq(memberships.poolId, pool.id));
    const sal = (
      await db
        .select({ id: memberships.id, status: memberships.status })
        .from(memberships)
        .where(eq(memberships.placeholderName, 'Sal Toosi'))
    )[0];
    expect(sal?.status).toBe('active');
    expect(rows).toHaveLength(3);
    expect(rows).toContainEqual({
      membershipId: you.id,
      matchId: played.id,
      side: 'away',
      source: 'app',
      ciphertext: null,
    });
    expect(rows).toContainEqual({
      membershipId: sal?.id,
      matchId: played.id,
      side: 'away',
      source: 'import',
      ciphertext: null,
    });
    expect(
      await db.select().from(importReadings).where(eq(importReadings.poolId, pool.id)),
    ).toEqual([]);
  });
});

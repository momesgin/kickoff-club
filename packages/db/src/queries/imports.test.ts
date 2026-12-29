import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { importReadings } from '../schema/imports.ts';
import { matches, results } from '../schema/matches.ts';
import { memberships, poolRules } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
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
    // A 1-1 draw: in this home-or-away pool, the away pick scores.
    await db.update(matches).set({ status: 'finished' }).where(eq(matches.id, played.id));
    await db.insert(results).values({ matchId: played.id, homeScore: 1, awayScore: 1 });
    const admin = await make.user('Robin');
    const pool = await make.pool(first.seasonId, admin.id);
    // The pool moved to the app at round 2, so round 1 becomes starting points.
    await db
      .update(poolRules)
      .set({ startsFromRoundId: second.id, pointsPerCorrectPick: 3, missedPickPoints: 1 })
      .where(eq(poolRules.poolId, pool.id));
    const you = await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    const imported = await make.membership({ poolId: pool.id, placeholderName: 'Kim' });
    return { admin, pool, played, open, you, imported, home, away, second };
  };

  it('loads the fixtures with our results, the players and the scoring rules', async () => {
    const { pool, played, open, you, imported, home } = await seasonWithTwoRounds();
    const context = await loadImportContext(connection.db, pool.id);
    expect(context?.firstRound).toBe(2);
    expect(context?.mode).toBe('starting');
    expect(context?.scoring).toEqual({ pointsPerCorrectPick: 3, missedPickPoints: 1 });
    expect(context?.matches).toContainEqual({
      id: played.id,
      roundNumber: 1,
      homeTeamId: home.id,
      awayTeamId: played.awayTeamId,
      winner: 'away',
    });
    expect(context?.matches.find((match) => match.id === open.id)?.winner).toBeNull();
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

  it('keeps a draw as a draw in a score league', async () => {
    const { db } = connection;
    const { pool, played } = await seasonWithTwoRounds();
    await db.update(poolRules).set({ pickStyle: 'score' }).where(eq(poolRules.poolId, pool.id));
    const context = await loadImportContext(db, pool.id);
    expect(context?.matches.find((match) => match.id === played.id)?.winner).toBe('draw');
  });

  it('saves starting points and new players, and only for this pool', async () => {
    const { db } = connection;
    const { admin, pool, you, imported } = await seasonWithTwoRounds();
    const { you: stranger } = await seasonWithTwoRounds();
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
      players: [
        { player: { membershipId: you.id }, points: 10 },
        { player: { membershipId: imported.id }, points: 4 },
        // Sent twice: the last one counts.
        { player: { membershipId: imported.id }, points: 7 },
        { player: { newName: '  Sal Toosi ' }, points: 12 },
        // Not allowed: another pool's member, a negative or broken number, an empty name.
        { player: { membershipId: stranger.id }, points: 99 },
        { player: { newName: 'Lee' }, points: -1 },
        { player: { newName: 'Ana' }, points: 1.5 },
        { player: { newName: '   ' }, points: 3 },
      ],
    });
    expect(result).toEqual({
      status: 'saved',
      players: 3,
      playersAdded: 1,
      totals: false,
    });

    const rows = await db
      .select({
        id: memberships.id,
        name: memberships.placeholderName,
        startingPoints: memberships.startingPoints,
      })
      .from(memberships)
      .where(eq(memberships.poolId, pool.id));
    expect(rows).toHaveLength(3);
    expect(rows).toContainEqual({ id: you.id, name: null, startingPoints: 10 });
    expect(rows).toContainEqual({ id: imported.id, name: 'Kim', startingPoints: 7 });
    expect(rows).toContainEqual(expect.objectContaining({ name: 'Sal Toosi', startingPoints: 12 }));
    const [strangerRow] = await db
      .select({ startingPoints: memberships.startingPoints })
      .from(memberships)
      .where(eq(memberships.id, stranger.id));
    expect(strangerRow?.startingPoints).toBe(0);
    expect(
      await db.select().from(importReadings).where(eq(importReadings.poolId, pool.id)),
    ).toEqual([]);
  });

  it('saves nothing in a score league once the first counted round has locked', async () => {
    const { db } = connection;
    const { pool, you, second } = await seasonWithTwoRounds();
    await db.update(rounds).set({ lockedAt: now }).where(eq(rounds.id, second.id));
    await db.update(poolRules).set({ pickStyle: 'score' }).where(eq(poolRules.poolId, pool.id));

    expect((await loadImportContext(db, pool.id))?.mode).toBe('locked');
    expect(
      await saveImport(db, {
        poolId: pool.id,
        now,
        players: [
          { player: { membershipId: you.id }, points: 10 },
          { player: { newName: 'Sal' }, points: 12 },
        ],
      }),
    ).toEqual({ status: 'locked' });
    const rows = await db
      .select({ startingPoints: memberships.startingPoints })
      .from(memberships)
      .where(eq(memberships.poolId, pool.id));
    expect(rows.map((row) => row.startingPoints)).toEqual([0, 0]);
  });

  it('saves totals in a home/away league that has started, counting the app’s points once (#671)', async () => {
    const { db } = connection;
    const { pool, you, imported, second } = await seasonWithTwoRounds();
    await db.update(rounds).set({ lockedAt: now }).where(eq(rounds.id, second.id));
    await db.insert(roundStandings).values({
      poolId: pool.id,
      roundId: second.id,
      membershipId: you.id,
      roundPoints: 6,
      correct: 2,
      wrong: 0,
      missed: 0,
      totalPoints: 6,
      rank: 1,
    });
    const save = (yours: number, kims: number) =>
      saveImport(db, {
        poolId: pool.id,
        now,
        players: [
          { player: { membershipId: imported.id }, points: kims },
          { player: { membershipId: you.id }, points: yours },
        ],
      });
    const starting = async () => {
      const rows = await db
        .select({ id: memberships.id, startingPoints: memberships.startingPoints })
        .from(memberships)
        .where(eq(memberships.poolId, pool.id));
      return [you.id, imported.id].map((id) => rows.find((row) => row.id === id)?.startingPoints);
    };

    expect((await loadImportContext(db, pool.id))?.mode).toBe('totals');
    expect(await save(90, 80)).toEqual({
      status: 'saved',
      players: 2,
      playersAdded: 0,
      totals: true,
    });
    expect(await starting()).toEqual([84, 80]);

    // A newer table replaces the older one.
    await save(95, 82);
    expect(await starting()).toEqual([89, 82]);

    // Less than the app counted: nobody changes.
    expect(await save(5, 99)).toEqual({ status: 'too-low', membershipId: you.id, counted: 6 });
    expect(await starting()).toEqual([89, 82]);
  });
});

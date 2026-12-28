import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { picks } from '../schema/picks.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  discardInvalidPicks,
  hasRoundToLock,
  listOpenablePicks,
  lockDueRounds,
  saveRevealedPicks,
} from './reveal.ts';

import type { DatabaseConnection } from '../database.ts';

const saturday = new Date('2026-12-12T12:30:00Z');
const sunday = new Date('2026-12-13T14:00:00Z');

describe('reveal queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const lockedAt = async (roundId: string) =>
    (await connection.db.select().from(rounds).where(eq(rounds.id, roundId)))[0]?.lockedAt;

  describe('lockDueRounds', () => {
    it('records the deadline once it has passed, and only once', async () => {
      const round = await make.round(15);
      await make.match({ roundId: round.id, kickoffAt: saturday });
      await make.match({ roundId: round.id, kickoffAt: sunday });

      expect(await lockDueRounds(connection.db, new Date(saturday.getTime() - 1))).toEqual([]);
      expect(await lockDueRounds(connection.db, sunday)).toContain(round.id);
      expect(await lockedAt(round.id)).toEqual(saturday);
      expect(await lockDueRounds(connection.db, sunday)).not.toContain(round.id);
    });

    it('uses the first kickoff that is actually played, not a postponed one', async () => {
      const round = await make.round(16);
      await make.match({ roundId: round.id, kickoffAt: saturday, status: 'postponed' });
      await make.match({ roundId: round.id, kickoffAt: sunday });

      // Saturday's postponed match has "kicked off", but the round's deadline is Sunday.
      expect(await lockDueRounds(connection.db, new Date(sunday.getTime() - 1))).not.toContain(
        round.id,
      );
      await lockDueRounds(connection.db, sunday);
      expect(await lockedAt(round.id)).toEqual(sunday);
    });
  });

  describe('a round with saved picks (#641)', () => {
    it('locks at the deadline they are sealed to when the first match was moved later', async () => {
      const round = await make.round(20);
      await connection.db.update(rounds).set({ closesBy: saturday }).where(eq(rounds.id, round.id));
      await make.match({ roundId: round.id, kickoffAt: sunday });

      const before = new Date(saturday.getTime() - 1);
      expect(await hasRoundToLock(connection.db, before)).toBe(false);
      expect(await lockDueRounds(connection.db, before)).not.toContain(round.id);

      expect(await hasRoundToLock(connection.db, saturday)).toBe(true);
      expect(await lockDueRounds(connection.db, saturday)).toContain(round.id);
      expect(await lockedAt(round.id)).toEqual(saturday);
      expect(await hasRoundToLock(connection.db, saturday)).toBe(false);
    });

    it('locks then too when every match is postponed', async () => {
      const round = await make.round(21);
      await connection.db.update(rounds).set({ closesBy: saturday }).where(eq(rounds.id, round.id));
      await make.match({ roundId: round.id, kickoffAt: saturday, status: 'postponed' });

      expect(await lockDueRounds(connection.db, saturday)).toContain(round.id);
      expect(await lockedAt(round.id)).toEqual(saturday);
    });
  });

  describe('sealed picks', () => {
    const setUp = async (drandRound = 100, part: 'tap' | 'score' | 'both' = 'tap') => {
      const round = await make.round(17);
      const user = await make.user();
      const pool = await make.pool(round.seasonId, user.id);
      await make.membership({ poolId: pool.id, userId: user.id });
      const match = await make.match({ roundId: round.id, kickoffAt: saturday });
      const [pick] = await connection.db
        .insert(picks)
        .values({
          userId: user.id,
          matchId: match.id,
          ...(part !== 'score' && { sideCiphertext: 'c', sideDrandRound: drandRound }),
          ...(part !== 'tap' && { scoreCiphertext: 'g', scoreDrandRound: drandRound }),
        })
        .returning();
      if (!pick) throw new Error('inserted');
      await connection.db.update(rounds).set({ lockedAt: saturday }).where(eq(rounds.id, round.id));
      return { ...pick, roundId: round.id };
    };

    it('never lists a pick of a round that isn’t locked (#641)', async () => {
      const pick = await setUp(100, 'both');
      await connection.db.update(rounds).set({ lockedAt: null }).where(eq(rounds.id, pick.roundId));

      const ids = (await listOpenablePicks(connection.db, 100, 100)).map((p) => p.id);
      expect(ids).not.toContain(pick.id);
    });

    it('lists picks whose drand round is out, and none before', async () => {
      const pick = await setUp();

      expect((await listOpenablePicks(connection.db, 99, 100)).map((p) => p.id)).not.toContain(
        pick.id,
      );
      expect(await listOpenablePicks(connection.db, 100, 100)).toContainEqual({
        id: pick.id,
        userId: pick.userId,
        matchId: pick.matchId,
        part: 'tap',
        ciphertext: 'c',
        drandRound: 100,
      });
    });

    it('lists the oldest drand rounds first, up to the limit', async () => {
      // Far below the rounds the other tests use, so their picks don't get in the way.
      const later = await setUp(12);
      const earlier = await setUp(10);
      const middle = await setUp(11);

      expect((await listOpenablePicks(connection.db, 12, 2)).map((p) => p.id)).toEqual([
        earlier.id,
        middle.id,
      ]);
      expect((await listOpenablePicks(connection.db, 12, 5)).map((p) => p.id)).toEqual([
        earlier.id,
        middle.id,
        later.id,
      ]);
    });

    it('saves many opened picks at once', async () => {
      const [first, second] = [await setUp(), await setUp()];

      expect(
        await saveRevealedPicks(
          connection.db,
          [
            { id: first.id, part: 'tap', tap: 'home' },
            { id: second.id, part: 'tap', tap: 'away' },
          ],
          saturday,
        ),
      ).toBe(2);
      expect(await saveRevealedPicks(connection.db, [], saturday)).toBe(0);
      const saved = await connection.db
        .select({ id: picks.id, side: picks.side })
        .from(picks)
        .where(inArray(picks.id, [first.id, second.id]));
      expect(saved).toEqual(
        expect.arrayContaining([
          { id: first.id, side: 'home' },
          { id: second.id, side: 'away' },
        ]),
      );
    });

    it('saves a revealed side once, then stops listing the pick', async () => {
      const pick = await setUp();
      const later = new Date(saturday.getTime() + 5_000);

      expect(
        await saveRevealedPicks(
          connection.db,
          [{ id: pick.id, part: 'tap', tap: 'away' }],
          saturday,
        ),
      ).toBe(1);
      expect(
        await saveRevealedPicks(connection.db, [{ id: pick.id, part: 'tap', tap: 'home' }], later),
      ).toBe(0);
      const [saved] = await connection.db.select().from(picks).where(eq(picks.id, pick.id));
      expect(saved).toMatchObject({ side: 'away', sideRevealedAt: saturday });
      expect((await listOpenablePicks(connection.db, 100, 100)).map((p) => p.id)).not.toContain(
        pick.id,
      );
    });

    it('discards a pick that opened to someone else’s row', async () => {
      const pick = await setUp();

      await discardInvalidPicks(connection.db, [{ id: pick.id, part: 'tap' }]);
      await discardInvalidPicks(connection.db, []);

      expect(await connection.db.select().from(picks).where(eq(picks.id, pick.id))).toEqual([]);
    });

    it('lists sealed taps and scores together, each as its own part', async () => {
      const pick = await setUp(13, 'both');

      const parts = (await listOpenablePicks(connection.db, 13, 100)).filter(
        (p) => p.id === pick.id,
      );
      expect(parts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ part: 'tap', ciphertext: 'c', drandRound: 13 }),
          expect.objectContaining({ part: 'score', ciphertext: 'g', drandRound: 13 }),
        ]),
      );
      expect(parts).toHaveLength(2);
    });

    it('saves an opened score and an opened tap of one pick, one at a time', async () => {
      const pick = await setUp(100, 'both');

      expect(
        await saveRevealedPicks(
          connection.db,
          [{ id: pick.id, part: 'score', score: { home: 3, away: 0 } }],
          saturday,
        ),
      ).toBe(1);
      let [saved] = await connection.db.select().from(picks).where(eq(picks.id, pick.id));
      expect(saved).toMatchObject({ homeGoals: 3, awayGoals: 0, side: null, sideRevealedAt: null });
      expect(saved?.scoreRevealedAt).toEqual(saturday);

      await saveRevealedPicks(connection.db, [{ id: pick.id, part: 'tap', tap: 'home' }], sunday);
      [saved] = await connection.db.select().from(picks).where(eq(picks.id, pick.id));
      expect(saved).toMatchObject({ side: 'home', homeGoals: 3, sideRevealedAt: sunday });
    });

    it('discards one bad part and keeps the other', async () => {
      const pick = await setUp(100, 'both');

      await discardInvalidPicks(connection.db, [{ id: pick.id, part: 'score' }]);

      const [kept] = await connection.db.select().from(picks).where(eq(picks.id, pick.id));
      expect(kept).toMatchObject({ sideCiphertext: 'c', scoreCiphertext: null });
      expect(kept?.scoreDrandRound).toBeNull();
    });
  });
});

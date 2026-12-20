import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { matches } from '../schema/matches.ts';
import { picks } from '../schema/picks.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { saveSealedPick } from './picks.ts';

import type { DatabaseConnection } from '../database.ts';

const kickoff = new Date('2026-12-13T15:00:00Z');
const before = new Date('2026-12-13T14:59:59Z');

describe('saveSealedPick', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setUp = async () => {
    const round = await make.round();
    const user = await make.user();
    const pool = await make.pool(round.seasonId, user.id);
    await make.membership({ poolId: pool.id, userId: user.id });
    const match = await make.match({ roundId: round.id, kickoffAt: kickoff });
    const pick = {
      userId: user.id,
      matchId: match.id,
      part: 'tap',
      drandRound: 5_000_000,
    } as const;
    return { match, pick };
  };

  const storedPicks = (matchId: string) =>
    connection.db.select().from(picks).where(eq(picks.matchId, matchId));

  it('saves a sealed pick before kickoff, with no plain side', async () => {
    const { match, pick } = await setUp();

    await expect(
      saveSealedPick(connection.db, { ...pick, ciphertext: 'sealed-1', now: before }),
    ).resolves.toBe('saved');

    const [stored] = await storedPicks(match.id);
    expect(stored).toMatchObject({
      sideCiphertext: 'sealed-1',
      side: null,
      sideRevealedAt: null,
      scoreCiphertext: null,
    });
  });

  it('replaces the pick when the player changes their mind before kickoff', async () => {
    const { match, pick } = await setUp();
    await saveSealedPick(connection.db, { ...pick, ciphertext: 'first', now: before });

    await saveSealedPick(connection.db, { ...pick, ciphertext: 'second', now: before });

    const stored = await storedPicks(match.id);
    expect(stored.map((p) => p.sideCiphertext)).toEqual(['second']);
  });

  it('refuses at and after kickoff', async () => {
    const { match, pick } = await setUp();

    await expect(
      saveSealedPick(connection.db, { ...pick, ciphertext: 'late', now: kickoff }),
    ).resolves.toBe('locked');
    await expect(storedPicks(match.id)).resolves.toEqual([]);
  });

  it('refuses when the match is no longer scheduled', async () => {
    const { match, pick } = await setUp();
    await connection.db
      .update(matches)
      .set({ status: 'postponed' })
      .where(eq(matches.id, match.id));

    await expect(
      saveSealedPick(connection.db, { ...pick, ciphertext: 'sealed', now: before }),
    ).resolves.toBe('locked');
  });

  it('never overwrites a revealed pick', async () => {
    const { match, pick } = await setUp();
    await saveSealedPick(connection.db, { ...pick, ciphertext: 'original', now: before });
    await connection.db
      .update(picks)
      .set({ side: 'home', sideRevealedAt: kickoff })
      .where(eq(picks.matchId, match.id));

    await expect(
      saveSealedPick(connection.db, { ...pick, ciphertext: 'tampered', now: before }),
    ).resolves.toBe('locked');
    const [stored] = await storedPicks(match.id);
    expect(stored).toMatchObject({ sideCiphertext: 'original', side: 'home' });
  });

  it('saves the score as its own part, leaving the tap alone', async () => {
    const { match, pick } = await setUp();
    await saveSealedPick(connection.db, { ...pick, ciphertext: 'tap', now: before });

    await expect(
      saveSealedPick(connection.db, { ...pick, part: 'score', ciphertext: 'score', now: before }),
    ).resolves.toBe('saved');

    const [stored] = await storedPicks(match.id);
    expect(stored).toMatchObject({ sideCiphertext: 'tap', scoreCiphertext: 'score' });
  });
});

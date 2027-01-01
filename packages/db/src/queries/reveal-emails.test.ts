import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { roundStandings } from '../schema/standings.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  claimRevealEmail,
  listRevealEmailCandidates,
  releaseRevealEmail,
} from './reveal-emails.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);
const now = at('2026-12-13T13:00:00Z');

describe('reveal email queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  /** A round that locked at 12:30 with Ana in its table, and Ben not in it yet. */
  const setUp = async (lockedAt = at('2026-12-13T12:30:00Z')) => {
    const round = await make.round(15);
    await connection.db.update(rounds).set({ lockedAt }).where(eq(rounds.id, round.id));
    const ana = await make.user('Ana');
    await connection.db
      .update(users)
      .set({ receiptEmails: true, revealAlerts: true })
      .where(eq(users.id, ana.id));
    const pool = await make.pool(round.seasonId, ana.id);
    const anaIn = await make.membership({ poolId: pool.id, userId: ana.id });
    await make.membership({ poolId: pool.id, userId: (await make.user('Ben')).id });
    await connection.db.insert(roundStandings).values({
      poolId: pool.id,
      roundId: round.id,
      membershipId: anaIn.id,
      roundPoints: 1,
      correct: 1,
      wrong: 0,
      missed: 0,
      totalPoints: 1,
      rank: 1,
    });
    return { round, ana, anaIn, pool };
  };

  const mine = async (roundId: string) =>
    (await listRevealEmailCandidates(connection.db, now)).filter((c) => c.roundId === roundId);

  it('lists players in the table of a round that just opened', async () => {
    const { round, ana, anaIn, pool } = await setUp();

    expect(await mine(round.id)).toEqual([
      {
        membershipId: anaIn.id,
        userId: ana.id,
        roundId: round.id,
        email: ana.email,
        timeZone: 'UTC',
        receiptEmails: true,
        revealAlerts: true,
        poolId: pool.id,
        poolName: 'Friday Five-a-side',
        roundNumber: 15,
        roundTitle: 'Matchweek 15',
        lockedAt: at('2026-12-13T12:30:00Z'),
        pickStyle: 'home_away',
      },
    ]);
  });

  it('sends once per player and round, and again after a failed send', async () => {
    const { round, anaIn } = await setUp();
    const claim = { membershipId: anaIn.id, roundId: round.id, now };

    expect(await claimRevealEmail(connection.db, claim)).toBe(true);
    expect(await claimRevealEmail(connection.db, claim)).toBe(false);
    expect(await mine(round.id)).toEqual([]);

    await releaseRevealEmail(connection.db, claim);
    expect(await mine(round.id)).toHaveLength(1);
  });

  it('skips players with both emails off, and rounds that opened days ago', async () => {
    const { round, ana } = await setUp();
    await connection.db
      .update(users)
      .set({ receiptEmails: false, revealAlerts: false })
      .where(eq(users.id, ana.id));
    expect(await mine(round.id)).toEqual([]);

    const old = await setUp(at('2026-12-06T12:30:00Z'));
    expect(await mine(old.round.id)).toEqual([]);
  });
});

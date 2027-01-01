import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { picks } from '../schema/picks.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  claimManualReminder,
  hasPickedRound,
  listRoundProgress,
  loadRoundTurnout,
  releaseManualReminder,
} from './round-progress.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');
const later = new Date('2026-12-13T12:30:00Z');

describe('round progress queries', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const setup = async () => {
    const round = await make.round();
    const [first, second, postponed] = [
      await make.match({ roundId: round.id, kickoffAt: later }),
      await make.match({ roundId: round.id, kickoffAt: later }),
      await make.match({ roundId: round.id, kickoffAt: later, status: 'postponed' }),
    ];
    const [admin, kim, lee, gone] = [
      await make.user('Admin'),
      await make.user('Kim'),
      await make.user('Lee'),
      await make.user('Gone'),
    ];
    const pool = await make.pool(round.seasonId, admin.id);
    const rows = {
      admin: await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' }),
      kim: await make.membership({ poolId: pool.id, userId: kim.id }),
      lee: await make.membership({ poolId: pool.id, userId: lee.id }),
      imported: await make.membership({ poolId: pool.id, placeholderName: 'Ali F' }),
    };
    await make.membership({ poolId: pool.id, userId: gone.id, status: 'left' });
    await connection.db.update(users).set({ reminder: 'off' }).where(eq(users.id, lee.id));
    const sealed = { sideCiphertext: 'sealed', sideDrandRound: 1 } as const;
    await connection.db.insert(picks).values([
      { ...sealed, userId: kim.id, matchId: first.id },
      { ...sealed, userId: kim.id, matchId: second.id },
      { ...sealed, userId: kim.id, matchId: postponed.id },
      { ...sealed, userId: lee.id, matchId: first.id },
    ]);
    return { pool, round, rows, kim, lee, admin };
  };

  it('counts picks per active player, leaving out matches that cannot be picked', async () => {
    const { pool, round } = await setup();
    const progress = await listRoundProgress(connection.db, {
      poolId: pool.id,
      roundId: round.id,
    });

    expect(progress.total).toBe(2);
    expect(
      progress.players.map(({ name, picked, reminder, remindedAt }) => ({
        name,
        picked,
        reminder,
        remindedAt,
      })),
    ).toEqual([
      { name: 'Admin', picked: 0, reminder: 'two_hours', remindedAt: null },
      { name: 'Ali F', picked: 0, reminder: null, remindedAt: null },
      { name: 'Kim', picked: 2, reminder: 'two_hours', remindedAt: null },
      { name: 'Lee', picked: 1, reminder: 'off', remindedAt: null },
    ]);
  });

  it('tells players who is in: counts, and the names still to pick', async () => {
    const { pool, round, rows } = await setup();

    // Exactly these fields: no email, no reminder setting and nothing of a pick.
    expect(
      await loadRoundTurnout(connection.db, { poolId: pool.id, roundId: round.id, listUpTo: 4 }),
    ).toEqual({
      total: 2,
      players: 3,
      complete: 1,
      stillToPick: [
        { membershipId: rows.admin.id, name: 'Admin', picked: 0 },
        { membershipId: rows.lee.id, name: 'Lee', picked: 1 },
      ],
      pickedAll: [rows.kim.id],
    });
  });

  it('gives only the counts in a league too big to list', async () => {
    const { pool, round } = await setup();

    expect(
      await loadRoundTurnout(connection.db, { poolId: pool.id, roundId: round.id, listUpTo: 3 }),
    ).toEqual({ total: 2, players: 3, complete: 1, stillToPick: null, pickedAll: null });
  });

  it('says whether a player has picked every match that can be picked', async () => {
    const { round, kim, lee, admin } = await setup();
    const picked = (userId: string, roundId = round.id) =>
      hasPickedRound(connection.db, { userId, roundId });

    expect(await picked(kim.id)).toBe(true);
    expect(await picked(lee.id)).toBe(false);
    expect(await picked(admin.id)).toBe(false);
    const empty = await make.round();
    expect(await picked(kim.id, empty.id)).toBe(false);
  });

  it('lets each player be reminded by hand once a round', async () => {
    const { pool, round, rows } = await setup();
    const claim = { membershipId: rows.admin.id, roundId: round.id, now };

    expect(await claimManualReminder(connection.db, claim)).toBe(true);
    expect(await claimManualReminder(connection.db, claim)).toBe(false);
    const progress = await listRoundProgress(connection.db, {
      poolId: pool.id,
      roundId: round.id,
    });
    expect(progress.players[0]?.remindedAt).toEqual(now);

    await releaseManualReminder(connection.db, claim);
    expect(await claimManualReminder(connection.db, claim)).toBe(true);
  });
});

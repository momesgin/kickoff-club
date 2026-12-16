import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { picks } from '../schema/picks.ts';
import { memberships, poolRules, pools } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  addPlaceholder,
  deletePlaceholder,
  handOverAdmin,
  leavePool,
  listPoolMembers,
  mergePlaceholder,
  removeImportedPicks,
  removeMember,
  renamePlaceholder,
  setCoAdmin,
  setStartingPoints,
} from './manage-members.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');

describe('manage members queries', () => {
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
    const [admin, kim, lee] = [
      await make.user('Admin'),
      await make.user('Kim'),
      await make.user('Lee'),
    ];
    const pool = await make.pool(round.seasonId, admin.id);
    const rows = {
      admin: await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' }),
      kim: await make.membership({ poolId: pool.id, userId: kim.id }),
      lee: await make.membership({ poolId: pool.id, userId: lee.id }),
      imported: await make.membership({ poolId: pool.id, placeholderName: 'Ali F' }),
    };
    await make.membership({
      poolId: pool.id,
      userId: (await make.user('Asking')).id,
      status: 'pending',
    });
    return { pool, round, admin, rows };
  };

  const roleOf = async (id: string) => {
    const [row] = await connection.db
      .select({ role: memberships.role, status: memberships.status })
      .from(memberships)
      .where(eq(memberships.id, id));
    return row;
  };

  it('lists members with their latest points, people who left last, requests not at all', async () => {
    const { pool, round, rows } = await setup();
    await connection.db.insert(roundStandings).values({
      poolId: pool.id,
      roundId: round.id,
      membershipId: rows.kim.id,
      roundPoints: 7,
      correct: 7,
      wrong: 3,
      missed: 0,
      totalPoints: 7,
      rank: 1,
    });
    await removeMember(connection.db, {
      poolId: pool.id,
      membershipId: rows.lee.id,
      by: 'admin',
      now,
    });

    const members = await listPoolMembers(connection.db, pool.id);
    expect(members.map(({ name, status, totalPoints }) => [name, status, totalPoints])).toEqual([
      ['Admin', 'active', 0],
      ['Ali F', 'active', 0],
      ['Kim', 'active', 7],
      ['Lee', 'left', 0],
    ]);
  });

  it('makes and unmakes co-admins, never touching the admin or a placeholder', async () => {
    const { pool, rows } = await setup();
    const set = (membershipId: string, coAdmin: boolean) =>
      setCoAdmin(connection.db, { poolId: pool.id, membershipId, coAdmin, now });

    expect(await set(rows.kim.id, true)).toBe(true);
    expect(await roleOf(rows.kim.id)).toEqual({ role: 'co_admin', status: 'active' });
    expect(await set(rows.kim.id, false)).toBe(true);
    expect(await set(rows.admin.id, true)).toBe(false);
    expect(await set(rows.imported.id, true)).toBe(false);
  });

  it('lets a co-admin remove players only, and nobody remove the admin', async () => {
    const { pool, rows } = await setup();
    await setCoAdmin(connection.db, {
      poolId: pool.id,
      membershipId: rows.kim.id,
      coAdmin: true,
      now,
    });
    const remove = (membershipId: string, by: 'admin' | 'co_admin') =>
      removeMember(connection.db, { poolId: pool.id, membershipId, by, now });

    expect(await remove(rows.kim.id, 'co_admin')).toBe(false);
    expect(await remove(rows.admin.id, 'admin')).toBe(false);
    expect(await remove(rows.lee.id, 'co_admin')).toBe(true);
    expect(await roleOf(rows.lee.id)).toEqual({ role: 'player', status: 'left' });
    expect(await remove(rows.kim.id, 'admin')).toBe(true);
    expect(await roleOf(rows.kim.id)).toEqual({ role: 'player', status: 'left' });
  });

  it('hands the pool to another player and keeps the old admin as co-admin', async () => {
    const { pool, admin, rows } = await setup();
    const handOver = (toMembershipId: string, fromUserId = admin.id) =>
      handOverAdmin(connection.db, { poolId: pool.id, fromUserId, toMembershipId, now });

    expect(await handOver(rows.imported.id)).toBe(false);
    expect(await handOver(rows.admin.id)).toBe(false);
    expect(await handOver(rows.lee.id, rows.kim.userId ?? '')).toBe(false);
    expect(await handOver(rows.kim.id)).toBe(true);
    expect(await roleOf(rows.kim.id)).toEqual({ role: 'admin', status: 'active' });
    expect(await roleOf(rows.admin.id)).toEqual({ role: 'co_admin', status: 'active' });
  });

  it('renames and deletes imported rows only', async () => {
    const { pool, round, rows } = await setup();
    const rename = (membershipId: string) =>
      renamePlaceholder(connection.db, {
        poolId: pool.id,
        membershipId,
        name: 'Ali Farahani',
        now,
      });
    expect(await rename(rows.kim.id)).toBe(false);
    expect(await rename(rows.imported.id)).toBe(true);
    expect((await listPoolMembers(connection.db, pool.id)).map((m) => m.name)).toContain(
      'Ali Farahani',
    );

    const match = await make.match({ roundId: round.id, kickoffAt: now });
    await connection.db.insert(picks).values({
      membershipId: rows.imported.id,
      matchId: match.id,
      side: 'home',
      revealedAt: now,
      source: 'import',
    });
    const remove = (membershipId: string) =>
      deletePlaceholder(connection.db, { poolId: pool.id, membershipId });
    expect(await remove(rows.kim.id)).toBe(false);
    expect(await remove(rows.imported.id)).toBe(true);
    expect(await roleOf(rows.imported.id)).toBeUndefined();
    expect(
      await connection.db.select().from(picks).where(eq(picks.matchId, match.id)),
    ).toHaveLength(0);
  });

  it('merges imported picks into a joined player, keeping their own and their sealed ones', async () => {
    const { pool, round, rows } = await setup();
    const [first, second, third] = [
      await make.match({ roundId: round.id, kickoffAt: now }),
      await make.match({ roundId: round.id, kickoffAt: now }),
      await make.match({ roundId: round.id, kickoffAt: now }),
    ];
    const imported = { membershipId: rows.imported.id, revealedAt: now, source: 'import' } as const;
    await connection.db.insert(picks).values([
      { ...imported, matchId: first.id, side: 'home' },
      { ...imported, matchId: second.id, side: 'home' },
      // Kim's own pick for the second match wins over the imported one.
      { membershipId: rows.kim.id, matchId: second.id, side: 'away', revealedAt: now },
      // A sealed pick names its row inside the seal, so it never moves.
      { membershipId: rows.imported.id, matchId: third.id, ciphertext: 'sealed', drandRound: 1 },
    ]);
    const merge = (placeholderId: string, intoMembershipId: string) =>
      mergePlaceholder(connection.db, { poolId: pool.id, placeholderId, intoMembershipId });

    expect(await merge(rows.kim.id, rows.lee.id)).toBeNull();
    expect(await merge(rows.imported.id, rows.imported.id)).toBeNull();
    expect(await merge(rows.imported.id, rows.kim.id)).toBe(1);
    expect(await roleOf(rows.imported.id)).toBeUndefined();

    const kims = await connection.db
      .select({ matchId: picks.matchId, side: picks.side })
      .from(picks)
      .where(eq(picks.membershipId, rows.kim.id));
    expect(kims).toEqual(
      expect.arrayContaining([
        { matchId: first.id, side: 'home' },
        { matchId: second.id, side: 'away' },
      ]),
    );
    expect(kims).toHaveLength(2);
  });

  it('removes only a member’s imported picks, with their rounds', async () => {
    const { pool, round, admin, rows } = await setup();
    const other = await make.pool(round.seasonId, admin.id);
    const [first, second] = [
      await make.match({ roundId: round.id, kickoffAt: now }),
      await make.match({ roundId: round.id, kickoffAt: now }),
    ];
    await connection.db.insert(picks).values([
      {
        membershipId: rows.kim.id,
        matchId: first.id,
        side: 'home',
        revealedAt: now,
        source: 'import',
      },
      // Kim's own pick, made in the app, stays.
      { membershipId: rows.kim.id, matchId: second.id, side: 'away', revealedAt: now },
      // Lee's imported pick isn't Kim's.
      {
        membershipId: rows.lee.id,
        matchId: first.id,
        side: 'draw',
        revealedAt: now,
        source: 'import',
      },
    ]);
    expect(
      (await listPoolMembers(connection.db, pool.id)).map((m) => [m.name, m.importedPicks]),
    ).toEqual([
      ['Admin', 0],
      ['Ali F', 0],
      ['Kim', 1],
      ['Lee', 1],
    ]);

    const remove = (poolId: string, membershipId: string) =>
      removeImportedPicks(connection.db, { poolId, membershipId });
    expect(await remove(other.id, rows.kim.id)).toBeNull();
    expect(await remove(pool.id, rows.kim.id)).toEqual({ picks: 1, rounds: [1] });
    expect(await remove(pool.id, rows.kim.id)).toBeNull();

    const left = await connection.db
      .select({ membershipId: picks.membershipId, matchId: picks.matchId })
      .from(picks)
      .where(eq(picks.matchId, first.id));
    expect(left).toEqual([{ membershipId: rows.lee.id, matchId: first.id }]);
    expect(
      await connection.db.select().from(picks).where(eq(picks.membershipId, rows.kim.id)),
    ).toHaveLength(1);
  });
  describe('leavePool', () => {
    it('marks a player left and keeps their row', async () => {
      const { pool, rows } = await setup();
      const kim = rows.kim.userId;
      if (!kim) throw new Error('No user');

      expect(await leavePool(connection.db, { poolId: pool.id, userId: kim, now })).toBe('left');
      expect(await roleOf(rows.kim.id)).toEqual({ role: 'player', status: 'left' });
      expect(await leavePool(connection.db, { poolId: pool.id, userId: kim, now })).toBe(
        'not-member',
      );
    });

    it('makes a co-admin a player as they leave', async () => {
      const { pool, rows } = await setup();
      await setCoAdmin(connection.db, {
        poolId: pool.id,
        membershipId: rows.lee.id,
        coAdmin: true,
        now,
      });
      const lee = rows.lee.userId;
      if (!lee) throw new Error('No user');

      expect(await leavePool(connection.db, { poolId: pool.id, userId: lee, now })).toBe('left');
      expect(await roleOf(rows.lee.id)).toEqual({ role: 'player', status: 'left' });
    });

    it('keeps the admin in', async () => {
      const { pool, admin, rows } = await setup();

      expect(await leavePool(connection.db, { poolId: pool.id, userId: admin.id, now })).toBe(
        'admin',
      );
      expect(await roleOf(rows.admin.id)).toEqual({ role: 'admin', status: 'active' });
    });

    it('does nothing for someone outside the pool', async () => {
      const { pool } = await setup();
      const stranger = await make.user('Stranger');

      expect(await leavePool(connection.db, { poolId: pool.id, userId: stranger.id, now })).toBe(
        'not-member',
      );
    });
  });
  describe('starting points', () => {
    const startingOf = async (id: string) => {
      const [row] = await connection.db
        .select({ points: memberships.startingPoints })
        .from(memberships)
        .where(eq(memberships.id, id));
      return row?.points;
    };

    it('sets them for players and placeholders, and marks the pool to be scored again', async () => {
      const { pool, rows } = await setup();
      await connection.db
        .update(pools)
        .set({ rescoreFromRound: null })
        .where(eq(pools.id, pool.id));
      const set = (membershipId: string, points: number) =>
        setStartingPoints(connection.db, { poolId: pool.id, membershipId, points, now });

      expect(await set(rows.kim.id, 40)).toEqual({ from: 0, to: 40 });
      expect(await set(rows.imported.id, 38)).toEqual({ from: 0, to: 38 });
      expect(await set(rows.kim.id, 42)).toEqual({ from: 40, to: 42 });
      expect(await startingOf(rows.kim.id)).toBe(42);
      const [marked] = await connection.db
        .select({ from: pools.rescoreFromRound })
        .from(pools)
        .where(eq(pools.id, pool.id));
      expect(marked?.from).toBe(1);

      const members = await listPoolMembers(connection.db, pool.id);
      expect(
        members.map(({ name, startingPoints, totalPoints }) => [name, startingPoints, totalPoints]),
      ).toEqual([
        ['Admin', 0, 0],
        ['Ali F', 38, 38],
        ['Kim', 42, 42],
        ['Lee', 0, 0],
      ]);
    });

    it('refuses people who left, are waiting, or are in another pool', async () => {
      const { pool, rows } = await setup();
      const other = await setup();
      await removeMember(connection.db, {
        poolId: pool.id,
        membershipId: rows.lee.id,
        by: 'admin',
        now,
      });
      const set = (poolId: string, membershipId: string) =>
        setStartingPoints(connection.db, { poolId, membershipId, points: 5, now });

      expect(await set(pool.id, rows.lee.id)).toBe('not-member');
      expect(await set(pool.id, other.rows.kim.id)).toBe('not-member');
    });

    it('locks them, and adding placeholders, once the first counted round locks', async () => {
      const { pool, round, rows } = await setup();
      await connection.db.update(rounds).set({ lockedAt: now }).where(eq(rounds.id, round.id));

      expect(
        await setStartingPoints(connection.db, {
          poolId: pool.id,
          membershipId: rows.kim.id,
          points: 10,
          now,
        }),
      ).toBe('locked');
      expect(await startingOf(rows.kim.id)).toBe(0);
      expect(
        await addPlaceholder(connection.db, { poolId: pool.id, name: 'Late', points: 3, now }),
      ).toBe('locked');
    });

    it('stays open while only rounds before a later start have locked', async () => {
      const { pool, round, rows } = await setup();
      const [later] = await connection.db
        .insert(rounds)
        .values({ seasonId: round.seasonId, number: 5 })
        .returning();
      if (!later) throw new Error('No round');
      await connection.db.update(rounds).set({ lockedAt: now }).where(eq(rounds.id, round.id));
      await connection.db
        .update(poolRules)
        .set({ startsFromRoundId: later.id })
        .where(eq(poolRules.poolId, pool.id));

      expect(
        await setStartingPoints(connection.db, {
          poolId: pool.id,
          membershipId: rows.kim.id,
          points: 12,
          now,
        }),
      ).toEqual({ from: 0, to: 12 });
    });

    it('adds a placeholder with a name and starting points', async () => {
      const { pool } = await setup();

      const added = await addPlaceholder(connection.db, {
        poolId: pool.id,
        name: 'Reza',
        points: 31,
        now,
      });
      if (typeof added === 'string') throw new Error(added);
      const [row] = await connection.db
        .select({
          name: memberships.placeholderName,
          userId: memberships.userId,
          status: memberships.status,
          points: memberships.startingPoints,
        })
        .from(memberships)
        .where(eq(memberships.id, added.membershipId));
      expect(row).toEqual({ name: 'Reza', userId: null, status: 'active', points: 31 });
    });

    it('moves a placeholder’s starting points to the person it is merged into', async () => {
      const { pool, rows } = await setup();
      const set = (membershipId: string, points: number) =>
        setStartingPoints(connection.db, { poolId: pool.id, membershipId, points, now });
      await set(rows.imported.id, 27);
      await set(rows.lee.id, 4);

      await mergePlaceholder(connection.db, {
        poolId: pool.id,
        placeholderId: rows.imported.id,
        intoMembershipId: rows.kim.id,
      });
      expect(await startingOf(rows.kim.id)).toBe(27);

      // A placeholder with none leaves the person's own as they are.
      const empty = await make.membership({ poolId: pool.id, placeholderName: 'Empty' });
      await mergePlaceholder(connection.db, {
        poolId: pool.id,
        placeholderId: empty.id,
        intoMembershipId: rows.lee.id,
      });
      expect(await startingOf(rows.lee.id)).toBe(4);
    });
  });
});

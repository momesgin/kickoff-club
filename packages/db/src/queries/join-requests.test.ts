import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { memberships } from '../schema/pools.ts';
import { roundStandings } from '../schema/standings.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  answerJoinRequest,
  findInviteCode,
  findMembershipStatus,
  findMyRequest,
  isPoolAdmin,
  listClaimablePlaceholders,
  listJoinRequests,
  listMyPendingPools,
  requestToJoin,
} from './join-requests.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);

describe('join request queries', () => {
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
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    return { pool, admin, round };
  };

  const statusOf = async (poolId: string, userId: string) => {
    const [row] = await connection.db
      .select({ status: memberships.status, leftAt: memberships.leftAt })
      .from(memberships)
      .where(and(eq(memberships.poolId, poolId), eq(memberships.userId, userId)));
    return row;
  };

  it('asks once, then reports the waiting request', async () => {
    const { pool } = await setup();
    const sam = await make.user('Sam');
    const ask = { inviteCode: pool.inviteCode, userId: sam.id, now: at('2026-12-10T12:00:00Z') };

    expect(await requestToJoin(connection.db, ask)).toEqual({
      status: 'requested',
      poolId: pool.id,
    });
    expect(await requestToJoin(connection.db, ask)).toEqual({
      status: 'pending',
      poolId: pool.id,
    });
    expect(await statusOf(pool.id, sam.id)).toEqual({ status: 'pending', leftAt: null });
    expect(await findMembershipStatus(connection.db, pool.id, sam.id)).toBe('pending');
    expect(await findMembershipStatus(connection.db, pool.id, (await make.user()).id)).toBe(
      undefined,
    );
  });

  it('tells members they are in and unknown codes apart', async () => {
    const { pool, admin } = await setup();
    const now = at('2026-12-10T12:00:00Z');
    expect(
      await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: admin.id, now }),
    ).toEqual({ status: 'member', poolId: pool.id });
    expect(
      await requestToJoin(connection.db, { inviteCode: 'nope', userId: admin.id, now }),
    ).toEqual({ status: 'not-found' });
  });

  it('lets the admin see requests oldest first, approve one and decline another', async () => {
    const { pool, admin } = await setup();
    const [kim, lee] = [await make.user('Kim'), await make.user('Lee')];
    await requestToJoin(connection.db, {
      inviteCode: pool.inviteCode,
      userId: lee.id,
      now: at('2026-12-10T09:00:00Z'),
    });
    await requestToJoin(connection.db, {
      inviteCode: pool.inviteCode,
      userId: kim.id,
      now: at('2026-12-10T10:00:00Z'),
    });

    const requests = await listJoinRequests(connection.db, pool.id);
    expect(requests.map((row) => [row.name, row.email])).toEqual([
      ['Lee', lee.email],
      ['Kim', kim.email],
    ]);
    const [leeRequest, kimRequest] = requests;
    if (!leeRequest || !kimRequest) throw new Error('requests missing');

    const now = at('2026-12-10T12:00:00Z');
    expect(
      await answerJoinRequest(connection.db, {
        poolId: pool.id,
        membershipId: leeRequest.membershipId,
        approve: true,
        now,
      }),
    ).toBe(true);
    expect(
      await answerJoinRequest(connection.db, {
        poolId: pool.id,
        membershipId: kimRequest.membershipId,
        approve: false,
        now,
      }),
    ).toBe(true);
    // Already answered: nothing left to change.
    expect(
      await answerJoinRequest(connection.db, {
        poolId: pool.id,
        membershipId: leeRequest.membershipId,
        approve: false,
        now,
      }),
    ).toBe(false);

    expect(await statusOf(pool.id, lee.id)).toEqual({ status: 'active', leftAt: null });
    expect(await statusOf(pool.id, kim.id)).toEqual({ status: 'left', leftAt: now });
    expect(await listJoinRequests(connection.db, pool.id)).toEqual([]);
    expect(await isPoolAdmin(connection.db, pool.id, admin.id)).toBe(true);
    expect(await findInviteCode(connection.db, pool.id)).toBe(pool.inviteCode);
    expect(await isPoolAdmin(connection.db, pool.id, lee.id)).toBe(false);
  });

  it('turns a declined or departed player back into a request when they ask again', async () => {
    const { pool } = await setup();
    const ola = await make.user('Ola');
    await make.membership({
      poolId: pool.id,
      userId: ola.id,
      status: 'left',
      leftAt: at('2026-11-01T00:00:00Z'),
    });

    expect(
      await requestToJoin(connection.db, {
        inviteCode: pool.inviteCode,
        userId: ola.id,
        now: at('2026-12-10T12:00:00Z'),
      }),
    ).toEqual({ status: 'requested', poolId: pool.id });
    expect(await statusOf(pool.id, ola.id)).toEqual({ status: 'pending', leftAt: null });
  });

  it('refuses to answer a request from another pool', async () => {
    const { pool } = await setup();
    const other = await setup();
    const max = await make.user('Max');
    await requestToJoin(connection.db, {
      inviteCode: pool.inviteCode,
      userId: max.id,
      now: at('2026-12-10T12:00:00Z'),
    });
    const [request] = await listJoinRequests(connection.db, pool.id);
    if (!request) throw new Error('request missing');

    expect(
      await answerJoinRequest(connection.db, {
        poolId: other.pool.id,
        membershipId: request.membershipId,
        approve: true,
        now: at('2026-12-10T12:00:00Z'),
      }),
    ).toBe(false);
    expect(await listMyPendingPools(connection.db, max.id)).toEqual([
      { poolId: pool.id, poolName: pool.name, inviteCode: pool.inviteCode },
    ]);
  });

  describe('claiming an imported row', () => {
    const imported = async () => {
      const { pool, round } = await setup();
      const placeholder = await make.membership({ poolId: pool.id, placeholderName: 'Mo M' });
      await make.membership({ poolId: pool.id, placeholderName: 'Majid' });
      await connection.db.insert(roundStandings).values({
        poolId: pool.id,
        roundId: round.id,
        membershipId: placeholder.id,
        roundPoints: 6,
        correct: 6,
        wrong: 4,
        missed: 0,
        totalPoints: 41,
        rank: 1,
      });
      return { pool, placeholder };
    };

    it('lists unclaimed rows with their points', async () => {
      const { pool, placeholder } = await imported();
      const rows = await listClaimablePlaceholders(connection.db, pool.id);
      expect(rows.map(({ name, totalPoints }) => [name, totalPoints]).sort()).toEqual([
        ['Majid', null],
        ['Mo M', 41],
      ]);
      expect(rows.find((row) => row.name === 'Mo M')?.membershipId).toBe(placeholder.id);
    });

    it('moves the person into the row when the admin approves', async () => {
      const { pool, placeholder } = await imported();
      const mo = await make.user('Mo');
      const ask = {
        inviteCode: pool.inviteCode,
        userId: mo.id,
        claimMembershipId: placeholder.id,
        now: at('2026-12-10T12:00:00Z'),
      };
      expect(await requestToJoin(connection.db, ask)).toEqual({
        status: 'requested',
        poolId: pool.id,
      });
      expect(await findMyRequest(connection.db, pool.id, mo.id)).toEqual({
        status: 'pending',
        claimName: 'Mo M',
      });
      const [request] = await listJoinRequests(connection.db, pool.id);
      expect(request?.claimName).toBe('Mo M');
      if (!request) throw new Error('request missing');

      expect(
        await answerJoinRequest(connection.db, {
          poolId: pool.id,
          membershipId: request.membershipId,
          approve: true,
          now: at('2026-12-10T13:00:00Z'),
        }),
      ).toBe(true);
      const rows = await connection.db
        .select({
          id: memberships.id,
          status: memberships.status,
          name: memberships.placeholderName,
        })
        .from(memberships)
        .where(eq(memberships.userId, mo.id));
      // One row, the imported one, with its points.
      expect(rows).toEqual([{ id: placeholder.id, status: 'active', name: null }]);
      expect(
        (await listClaimablePlaceholders(connection.db, pool.id)).map((row) => row.name),
      ).toEqual(['Majid']);
    });

    it('joins as a new player if someone else took the row first', async () => {
      const { pool, placeholder } = await imported();
      const [first, second] = [await make.user('First'), await make.user('Second')];
      for (const user of [first, second]) {
        await requestToJoin(connection.db, {
          inviteCode: pool.inviteCode,
          userId: user.id,
          claimMembershipId: placeholder.id,
          now: at('2026-12-10T12:00:00Z'),
        });
      }
      const requests = await listJoinRequests(connection.db, pool.id);
      for (const request of requests) {
        await answerJoinRequest(connection.db, {
          poolId: pool.id,
          membershipId: request.membershipId,
          approve: true,
          now: at('2026-12-10T13:00:00Z'),
        });
      }
      const ids = await connection.db
        .select({ userId: memberships.userId, id: memberships.id })
        .from(memberships)
        .where(eq(memberships.poolId, pool.id));
      const ownerOf = (userId: string) => ids.find((row) => row.userId === userId)?.id;
      expect([ownerOf(first.id), ownerOf(second.id)]).toContain(placeholder.id);
      expect(ownerOf(first.id)).not.toBe(ownerOf(second.id));
    });

    it('ignores a claim from someone who played here before', async () => {
      const { pool, placeholder } = await imported();
      const ola = await make.user('Ola');
      await make.membership({ poolId: pool.id, userId: ola.id, status: 'left' });
      await requestToJoin(connection.db, {
        inviteCode: pool.inviteCode,
        userId: ola.id,
        claimMembershipId: placeholder.id,
        now: at('2026-12-10T12:00:00Z'),
      });
      expect(await findMyRequest(connection.db, pool.id, ola.id)).toEqual({
        status: 'pending',
        claimName: null,
      });
    });

    it('ignores a claim on a row from another pool', async () => {
      const { pool } = await imported();
      const other = await imported();
      const kai = await make.user('Kai');
      await requestToJoin(connection.db, {
        inviteCode: pool.inviteCode,
        userId: kai.id,
        claimMembershipId: other.placeholder.id,
        now: at('2026-12-10T12:00:00Z'),
      });
      expect(await findMyRequest(connection.db, pool.id, kai.id)).toEqual({
        status: 'pending',
        claimName: null,
      });
    });
  });
});

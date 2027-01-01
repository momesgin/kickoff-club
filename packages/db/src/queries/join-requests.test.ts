import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rounds } from '../schema/competitions.ts';
import { memberships, pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  answerJoinRequest,
  findInviteCode,
  findJoinMode,
  findMembershipStatus,
  isPoolAdmin,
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

  const setup = async (joinApproval = true) => {
    const round = await make.round();
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    await connection.db.update(pools).set({ joinApproval }).where(eq(pools.id, pool.id));
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    return { pool, admin };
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

  it('lets anyone into a public league at once, a waiting request too (#529)', async () => {
    const { pool } = await setup();
    const sam = await make.user('Sam');
    const now = at('2026-12-10T12:00:00Z');
    const ask = { inviteCode: pool.inviteCode, userId: sam.id, now };
    expect(await requestToJoin(connection.db, ask)).toEqual({
      status: 'requested',
      poolId: pool.id,
    });

    await connection.db.update(pools).set({ visibility: 'public' }).where(eq(pools.id, pool.id));
    expect(await findJoinMode(connection.db, pool.id)).toBe('public');
    expect(await requestToJoin(connection.db, ask)).toEqual({ status: 'joined', poolId: pool.id });
    expect(await statusOf(pool.id, sam.id)).toEqual({ status: 'active', leftAt: null });

    const kim = await make.user('Kim');
    expect(
      await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: kim.id, now }),
    ).toEqual({ status: 'joined', poolId: pool.id });
  });

  it('lets a new player in at once from the link, unless the admin approves players (#713)', async () => {
    const { pool } = await setup(false);
    const now = at('2026-12-10T12:00:00Z');
    const ask = async (name: string) => {
      const user = await make.user(name);
      const input = { inviteCode: pool.inviteCode, userId: user.id, now };
      return { input, result: await requestToJoin(connection.db, input) };
    };
    const joined = { status: 'joined', poolId: pool.id };
    const requested = { status: 'requested', poolId: pool.id };
    expect(await findJoinMode(connection.db, pool.id)).toBe('link');
    const sam = await ask('Sam');
    expect(sam.result).toEqual(joined);
    expect(await statusOf(pool.id, sam.input.userId)).toEqual({ status: 'active', leftAt: null });

    await connection.db.update(pools).set({ joinApproval: true }).where(eq(pools.id, pool.id));
    expect(await findJoinMode(connection.db, pool.id)).toBe('approval');
    const kim = await ask('Kim');
    expect(kim.result).toEqual(requested);

    // Turning approval off again doesn't answer for the admin.
    await connection.db.update(pools).set({ joinApproval: false }).where(eq(pools.id, pool.id));
    expect(await requestToJoin(connection.db, kim.input)).toEqual({
      status: 'pending',
      poolId: pool.id,
    });
  });

  it('makes a removed player ask, also when the link lets others in at once (#713)', async () => {
    const { pool } = await setup(false);
    const ola = await make.user('Ola');
    const now = at('2026-12-10T12:00:00Z');
    await make.membership({ poolId: pool.id, userId: ola.id, status: 'left', leftAt: now });
    expect(
      await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: ola.id, now }),
    ).toEqual({ status: 'requested', poolId: pool.id });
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

  it('lets nobody new join once the season is over, but keeps the players it has', async () => {
    const round = await make.round();
    const admin = await make.user('Admin');
    const pool = await make.pool(round.seasonId, admin.id);
    await connection.db.update(pools).set({ joinApproval: true }).where(eq(pools.id, pool.id));
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    const [early, late, member] = [
      await make.user('Early'),
      await make.user('Late'),
      await make.user('In'),
    ];
    const now = at('2027-05-25T12:00:00Z');
    await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: early.id, now });
    await make.membership({ poolId: pool.id, userId: member.id });
    const [request] = await listJoinRequests(connection.db, pool.id);
    if (!request) throw new Error('request missing');
    // The season's only round is played and locked: the season is over.
    await make.match({
      roundId: round.id,
      kickoffAt: at('2027-05-23T15:00:00Z'),
      status: 'finished',
    });
    await connection.db
      .update(rounds)
      .set({ lockedAt: at('2027-05-23T15:00:00Z') })
      .where(eq(rounds.id, round.id));

    expect(
      await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: late.id, now }),
    ).toEqual({ status: 'closed', poolId: pool.id });
    expect(await statusOf(pool.id, late.id)).toBeUndefined();
    expect(
      await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: member.id, now }),
    ).toEqual({ status: 'member', poolId: pool.id });
    const answer = { poolId: pool.id, membershipId: request.membershipId, now };
    expect(await answerJoinRequest(connection.db, { ...answer, approve: true })).toBe(false);
    expect(await answerJoinRequest(connection.db, { ...answer, approve: false })).toBe(true);
  });
});

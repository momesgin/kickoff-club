import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { memberships, pools } from '../schema/pools.ts';
import { users } from '../schema/users.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import {
  addEmailInvites,
  cancelEmailInvite,
  findEmailInviteFor,
  listEmailInvites,
} from './email-invites.ts';
import { requestToJoin } from './join-requests.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-10T12:00:00Z');

describe('email invite queries', () => {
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
    await connection.db.update(pools).set({ joinApproval: true }).where(eq(pools.id, pool.id));
    await make.membership({ poolId: pool.id, userId: admin.id, role: 'admin' });
    return { pool, admin };
  };

  const verified = async (name: string) => {
    const user = await make.user(name);
    await connection.db.update(users).set({ emailVerified: true }).where(eq(users.id, user.id));
    return user;
  };

  it('invites each new address once and skips members', async () => {
    const { pool, admin } = await setup();
    const input = { poolId: pool.id, invitedBy: admin.id, now };

    expect(
      await addEmailInvites(connection.db, {
        ...input,
        emails: [' Dan@Example.com', 'sara@example.com', 'dan@example.com', admin.email],
      }),
    ).toEqual({
      invited: ['dan@example.com', 'sara@example.com'],
      alreadyInvited: [],
      alreadyMembers: [admin.email],
    });
    expect(
      await addEmailInvites(connection.db, { ...input, emails: ['sara@example.com'] }),
    ).toEqual({ invited: [], alreadyInvited: ['sara@example.com'], alreadyMembers: [] });
    expect((await listEmailInvites(connection.db, pool.id)).map((row) => row.email)).toEqual([
      'dan@example.com',
      'sara@example.com',
    ]);
  });

  it('lets an invited, verified address join without approval, once', async () => {
    const { pool, admin } = await setup();
    const kim = await verified('Kim');
    await addEmailInvites(connection.db, {
      poolId: pool.id,
      invitedBy: admin.id,
      emails: [kim.email],
      now,
    });

    expect(await findEmailInviteFor(connection.db, pool.id, kim.id)).toBeDefined();
    expect(
      await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: kim.id, now }),
    ).toEqual({ status: 'joined', poolId: pool.id });
    const [row] = await connection.db
      .select({ status: memberships.status, joinedAt: memberships.joinedAt })
      .from(memberships)
      .where(eq(memberships.userId, kim.id));
    expect(row).toEqual({ status: 'active', joinedAt: now });
    expect(await listEmailInvites(connection.db, pool.id)).toEqual([]);
  });

  it('ignores an invite for an address nobody has verified', async () => {
    const { pool, admin } = await setup();
    const lee = await make.user('Lee');
    await addEmailInvites(connection.db, {
      poolId: pool.id,
      invitedBy: admin.id,
      emails: [lee.email],
      now,
    });

    expect(await findEmailInviteFor(connection.db, pool.id, lee.id)).toBeUndefined();
    expect(
      await requestToJoin(connection.db, { inviteCode: pool.inviteCode, userId: lee.id, now }),
    ).toEqual({ status: 'requested', poolId: pool.id });
  });

  it('turns a waiting request into a member when the admin then invites them by email', async () => {
    const { pool, admin } = await setup();
    const max = await verified('Max');
    const ask = { inviteCode: pool.inviteCode, userId: max.id, now };
    expect(await requestToJoin(connection.db, ask)).toEqual({
      status: 'requested',
      poolId: pool.id,
    });
    await addEmailInvites(connection.db, {
      poolId: pool.id,
      invitedBy: admin.id,
      emails: [max.email],
      now,
    });
    expect(await requestToJoin(connection.db, ask)).toEqual({ status: 'joined', poolId: pool.id });
  });

  it('cancels only its own pool’s invites', async () => {
    const { pool, admin } = await setup();
    const other = await setup();
    await addEmailInvites(connection.db, {
      poolId: pool.id,
      invitedBy: admin.id,
      emails: ['ola@example.com'],
      now,
    });
    const [invite] = await listEmailInvites(connection.db, pool.id);
    if (!invite) throw new Error('invite missing');

    expect(
      await cancelEmailInvite(connection.db, { poolId: other.pool.id, inviteId: invite.id }),
    ).toBe(false);
    expect(await cancelEmailInvite(connection.db, { poolId: pool.id, inviteId: invite.id })).toBe(
      true,
    );
    expect(await listEmailInvites(connection.db, pool.id)).toEqual([]);
  });
});

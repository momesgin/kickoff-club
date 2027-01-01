import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { appActivity } from '../schema/app-activity.ts';
import { oauthClients, oauthConsents } from '../schema/oauth.ts';
import { pools } from '../schema/pools.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { countAppActivity, listAppActivity, recordAppActivity } from './app-activity.ts';
import { disconnectApp } from './connected-apps.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-14T12:00:00Z');
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);

describe('connected apps’ activity (#48)', () => {
  let connection: DatabaseConnection;
  let make: ReturnType<typeof fixtures>;

  beforeAll(async () => {
    connection = await createTestDatabase();
    make = fixtures(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  let run = 0;
  const connect = async (userId: string, name: string | null, connectedAt: Date) => {
    run += 1;
    const clientId = `activity-client-${String(run)}`;
    await connection.db
      .insert(oauthClients)
      .values({ clientId, name, redirectUris: ['http://127.0.0.1/callback'] });
    await connection.db
      .insert(oauthConsents)
      .values({ clientId, userId, scopes: ['openid'], createdAt: connectedAt });
    return clientId;
  };

  it('lists what a person’s apps did, newest first, with the connect from the consent', async () => {
    const { db } = connection;
    const round = await make.round();
    const me = await make.user();
    const other = await make.user();
    const pool = await make.pool(round.seasonId, me.id);
    const claude = await connect(me.id, 'Claude', days(-2));
    const theirs = await connect(other.id, 'Theirs', days(-2));

    await recordAppActivity(db, {
      userId: me.id,
      clientId: claude,
      action: 'my_pools',
      now: days(-1),
    });
    await recordAppActivity(db, {
      userId: me.id,
      clientId: claude,
      action: 'my_picks',
      poolId: pool.id,
      now,
    });
    await recordAppActivity(db, { userId: other.id, clientId: theirs, action: 'my_pools', now });

    const entries = await listAppActivity(db, me.id, now);
    expect(
      entries.map(({ appName, action, poolName, at }) => ({ appName, action, poolName, at })),
    ).toEqual([
      { appName: 'Claude', action: 'my_picks', poolName: pool.name, at: now },
      { appName: 'Claude', action: 'my_pools', poolName: null, at: days(-1) },
      { appName: 'Claude', action: 'connected', poolName: null, at: days(-2) },
    ]);
  });

  it('keeps the connect and the disconnect after the app is disconnected', async () => {
    const { db } = connection;
    const me = await make.user();
    const app = await connect(me.id, null, days(-3));

    expect(await disconnectApp(db, { userId: me.id, clientId: app, now })).toBe(true);
    const entries = await listAppActivity(db, me.id, now);
    expect(entries.map(({ appName, action, at }) => ({ appName, action, at }))).toEqual([
      { appName: 'An app', action: 'disconnected', at: now },
      { appName: 'An app', action: 'connected', at: days(-3) },
    ]);
  });

  it('keeps the line when its pool is deleted, without the pool’s name', async () => {
    const { db } = connection;
    const round = await make.round();
    const me = await make.user();
    const pool = await make.pool(round.seasonId, me.id);
    const app = await connect(me.id, 'Claude', days(-1));
    await recordAppActivity(db, {
      userId: me.id,
      clientId: app,
      action: 'standings',
      poolId: pool.id,
      now,
    });

    await db.delete(pools).where(eq(pools.id, pool.id));
    const [latest] = await listAppActivity(db, me.id, now);
    expect(latest).toMatchObject({ action: 'standings', poolName: null });
  });

  it('shows the last 90 days and deletes older activity when it records', async () => {
    const { db } = connection;
    const me = await make.user();
    const app = await connect(me.id, 'Claude', days(-200));
    await recordAppActivity(db, {
      userId: me.id,
      clientId: app,
      action: 'my_pools',
      now: days(-100),
    });
    await recordAppActivity(db, {
      userId: me.id,
      clientId: app,
      action: 'my_pools',
      now: days(-89),
    });

    // The consent is older than 90 days, and the call 100 days ago is too old to show.
    expect((await listAppActivity(db, me.id, now)).map((entry) => entry.at)).toEqual([days(-89)]);
    expect((await listAppActivity(db, me.id, days(-95))).length).toBe(2);

    await recordAppActivity(db, { userId: me.id, clientId: app, action: 'my_pools', now });
    // Recording now deleted the call 100 days ago for good.
    expect((await listAppActivity(db, me.id, days(-95))).map((entry) => entry.at)).toEqual([
      now,
      days(-89),
    ]);
  });

  it('counts the last 90 days and the last 7, connects included, for this person only', async () => {
    const { db } = connection;
    const me = await make.user();
    const other = await make.user();
    expect(await countAppActivity(db, me.id, now)).toEqual({ total: 0, lastWeek: 0 });

    const claude = await connect(me.id, 'Claude', days(-2));
    await connect(me.id, 'Cursor', days(-200));
    const theirs = await connect(other.id, 'Theirs', days(-1));
    for (const at of [days(-100), days(-30), days(-8), days(-6), now]) {
      // Inserted directly, as recording deletes what is older than 90 days.
      await db
        .insert(appActivity)
        .values({ userId: me.id, clientId: claude, action: 'my_pools', at });
    }
    await recordAppActivity(db, { userId: other.id, clientId: theirs, action: 'my_pools', now });

    const counts = await countAppActivity(db, me.id, now);
    expect(counts).toEqual({ total: 5, lastWeek: 3 });
    expect(counts.total).toBe((await listAppActivity(db, me.id, now)).length);
  });
});

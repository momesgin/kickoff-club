import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  oauthAccessTokens,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
} from '../schema/oauth.ts';
import { createTestDatabase, fixtures } from '../testing/index.ts';
import { checkAppConnection, disconnectApp, listConnectedApps } from './connected-apps.ts';

import type { DatabaseConnection } from '../database.ts';

const now = new Date('2026-12-14T12:00:00Z');
const minutes = (n: number) => new Date(now.getTime() + n * 60_000);

describe('connected apps (#48)', () => {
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
  /** An app the person connected, with a token pair, as the sign-in leaves it. */
  const connect = async (userId: string, name: string | null, connectedAt = now) => {
    run += 1;
    const clientId = `client-${String(run)}`;
    await connection.db
      .insert(oauthClients)
      .values({ clientId, name, redirectUris: ['http://127.0.0.1/callback'] });
    await connection.db
      .insert(oauthConsents)
      .values({ clientId, userId, scopes: ['openid'], createdAt: connectedAt });
    const [refresh] = await connection.db
      .insert(oauthRefreshTokens)
      .values({ token: `refresh-${String(run)}`, clientId, userId, scopes: ['openid'] })
      .returning();
    await connection.db.insert(oauthAccessTokens).values({
      token: `access-${String(run)}`,
      clientId,
      userId,
      refreshId: refresh?.id,
      scopes: ['openid'],
    });
    return clientId;
  };

  it('lists the apps a person connected, oldest first', async () => {
    const me = await make.user();
    const other = await make.user();
    const claude = await connect(me.id, ' Claude ', minutes(-60));
    const unnamed = await connect(me.id, null);
    await connect(other.id, 'Someone else’s app');

    expect(await listConnectedApps(connection.db, me.id)).toEqual([
      { clientId: claude, name: 'Claude', connectedAt: minutes(-60), lastUsedAt: null },
      { clientId: unnamed, name: 'An app', connectedAt: now, lastUsedAt: null },
    ]);
  });

  it('notes when a connected app was used, at most once a minute', async () => {
    const me = await make.user();
    const app = await connect(me.id, 'Claude');
    const lastUsed = async () => (await listConnectedApps(connection.db, me.id))[0]?.lastUsedAt;

    expect(await checkAppConnection(connection.db, { userId: me.id, clientId: app, now })).toBe(
      true,
    );
    expect(await lastUsed()).toEqual(now);
    await checkAppConnection(connection.db, { userId: me.id, clientId: app, now: minutes(0.5) });
    expect(await lastUsed()).toEqual(now);
    await checkAppConnection(connection.db, { userId: me.id, clientId: app, now: minutes(2) });
    expect(await lastUsed()).toEqual(minutes(2));
  });

  it('turns away an app the person never connected', async () => {
    const me = await make.user();
    const other = await make.user();
    const theirs = await connect(other.id, 'Claude');

    expect(await checkAppConnection(connection.db, { userId: me.id, clientId: theirs, now })).toBe(
      false,
    );
  });

  it('disconnects an app and removes its tokens, leaving other apps and people alone', async () => {
    const me = await make.user();
    const other = await make.user();
    const gone = await connect(me.id, 'Claude');
    const kept = await connect(me.id, 'Other app');
    await connection.db
      .insert(oauthConsents)
      .values({ clientId: gone, userId: other.id, scopes: ['openid'] });

    expect(await disconnectApp(connection.db, { userId: me.id, clientId: gone, now })).toBe(true);
    expect((await listConnectedApps(connection.db, me.id)).map((app) => app.clientId)).toEqual([
      kept,
    ]);
    expect(await checkAppConnection(connection.db, { userId: me.id, clientId: gone, now })).toBe(
      false,
    );
    expect(await checkAppConnection(connection.db, { userId: other.id, clientId: gone, now })).toBe(
      true,
    );
    const tokens = await connection.db.select().from(oauthRefreshTokens);
    expect(tokens.some((token) => token.clientId === gone && token.userId === me.id)).toBe(false);
    expect(await disconnectApp(connection.db, { userId: me.id, clientId: gone, now })).toBe(false);
  });
});

// @vitest-environment node
import { createHash, randomBytes } from 'node:crypto';

import { oauthProviderAuthServerMetadata } from '@better-auth/oauth-provider';
import {
  checkAppConnection,
  disconnectApp,
  listAppActivity,
  listConnectedApps,
  schema,
} from '@kickoff/db';
import { createTestDatabase } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createBetterAuth, mcpResource } from './better-auth.ts';
import { mcpResourceMetadata, verifyMcpToken } from './oauth.ts';

import type { BetterAuth } from './better-auth.ts';
import type { DatabaseConnection } from '@kickoff/db';
import type { EmailMessage } from '@kickoff/email';

const baseUrl = 'https://kickoff.test';
const callback = 'http://127.0.0.1:33418/callback';
const resource = mcpResource(baseUrl);

const base64url = (bytes: Buffer) => bytes.toString('base64url');

describe('OAuth for AI apps (#48)', () => {
  let connection: DatabaseConnection;
  let auth: BetterAuth;
  const sent: EmailMessage[] = [];
  const email = { send: (message: EmailMessage) => Promise.resolve(void sent.push(message)) };

  beforeAll(async () => {
    connection = await createTestDatabase();
    auth = createBetterAuth({
      db: connection.db,
      email,
      secret: 'x'.repeat(32),
      baseUrl,
      rateLimit: false,
    });
  });

  afterAll(async () => {
    await connection.close();
  });

  const isConnected = (userId: string, clientId: string) =>
    checkAppConnection(connection.db, { userId, clientId, now: new Date() });

  const call = (path: string, init: RequestInit = {}) =>
    auth.handler(new Request(`${baseUrl}/api/auth${path}`, init));

  const json = (body: unknown, cookie = '') => ({
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: baseUrl, cookie },
    body: JSON.stringify(body),
  });

  /** Signs in by email code, from the sign-in page an app was sent to (its signed query). */
  const signIn = async (address: string, oauthQuery: string) => {
    const withQuery = (body: object) => json({ ...body, oauth_query: oauthQuery });
    await call('/email-otp/send-verification-otp', withQuery({ email: address, type: 'sign-in' }));
    const otp = /is (\d{6})/.exec(sent.at(-1)?.text ?? '')?.[1] ?? '';
    const response = await call('/sign-in/email-otp', withQuery({ email: address, otp }));
    const cookie = response.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; ');
    return { cookie, body: (await response.json()) as { redirect?: boolean; url?: string } };
  };

  /** Registers an app the way Claude does: public, with PKCE, for the MCP endpoint. */
  const register = async () => {
    const response = await call(
      '/oauth2/register',
      json({
        client_name: 'Claude',
        redirect_uris: [callback],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      }),
    );
    expect(response.status).toBe(201);
    return ((await response.json()) as { client_id: string }).client_id;
  };

  /** Runs sign-in, consent and the code exchange; returns the token response. */
  const connect = async (address: string) => {
    const clientId = await register();
    const verifier = base64url(randomBytes(32));
    const challenge = base64url(createHash('sha256').update(verifier).digest());
    const query = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: callback,
      scope: 'openid offline_access',
      state: 'state-1',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      resource,
    });

    // Not signed in yet: the app's request is sent to the sign-in page, signed.
    const authorize = await call(`/oauth2/authorize?${query.toString()}`, { redirect: 'manual' });
    const signInUrl = new URL(authorize.headers.get('location') ?? '', baseUrl);
    expect(signInUrl.pathname).toBe('/sign-in');

    // Signing in there carries on to the approval page.
    const { cookie, body } = await signIn(address, signInUrl.search.slice(1));
    expect(body.redirect).toBe(true);
    const consentUrl = new URL(body.url ?? '', baseUrl);
    expect(consentUrl.pathname).toBe('/connect');

    const consent = await call(
      '/oauth2/consent',
      json({ accept: true, oauth_query: consentUrl.search.slice(1) }, cookie),
    );
    const { url } = (await consent.json()) as { url: string };
    const back = new URL(url);
    expect(back.origin + back.pathname).toBe(callback);
    expect(back.searchParams.get('state')).toBe('state-1');

    const token = await call('/oauth2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: back.searchParams.get('code') ?? '',
        redirect_uri: callback,
        client_id: clientId,
        code_verifier: verifier,
        resource,
      }),
    });
    expect(token.status).toBe(200);
    return {
      clientId,
      cookie,
      ...((await token.json()) as { access_token: string; refresh_token: string }),
    };
  };

  it('lets an app register itself, get the person’s yes, and call the MCP endpoint as them', async () => {
    const { access_token, clientId } = await connect('claude.user@example.com');
    const [user] = await connection.db.select().from(schema.users);

    const request = new Request(resource, {
      method: 'POST',
      headers: { authorization: `Bearer ${access_token}` },
    });
    expect(await verifyMcpToken(auth, request, isConnected)).toEqual({
      ok: true,
      userId: user?.id,
      clientId,
    });
    // The person's yes shows in the app's activity.
    const activity = await listAppActivity(connection.db, user?.id ?? '', new Date());
    expect(activity).toMatchObject([{ appName: 'Claude', action: 'connected' }]);
  });

  it('stops an app at once when the person disconnects it, and its refresh token too', async () => {
    const { access_token, refresh_token, clientId } = await connect('disconnect.me@example.com');
    const [user] = (await connection.db.select().from(schema.users)).filter(
      (row) => row.email === 'disconnect.me@example.com',
    );
    const userId = user?.id ?? '';
    const mcp = () =>
      verifyMcpToken(
        auth,
        new Request(resource, {
          method: 'POST',
          headers: { authorization: `Bearer ${access_token}` },
        }),
        isConnected,
      );

    expect(await mcp()).toEqual({ ok: true, userId, clientId });
    const [app] = await listConnectedApps(connection.db, userId);
    expect(app).toMatchObject({ clientId, name: 'Claude' });
    expect(app?.connectedAt).toBeInstanceOf(Date);
    expect(app?.lastUsedAt).toBeInstanceOf(Date);

    await disconnectApp(connection.db, { userId, clientId, now: new Date() });
    const after = await mcp();
    expect(after.ok).toBe(false);
    if (!after.ok) expect(after.response.status).toBe(401);
    const refreshed = await call('/oauth2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token,
        client_id: clientId,
        resource,
      }),
    });
    expect(refreshed.status).toBe(400);
  });

  it('turns away a request with no token or a bad one, saying where to sign in', async () => {
    for (const authorization of [undefined, 'Bearer not-a-token']) {
      const request = new Request(resource, {
        method: 'POST',
        headers: authorization ? { authorization } : {},
      });
      const result = await verifyMcpToken(auth, request, isConnected);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.response.status).toBe(401);
      expect(result.response.headers.get('www-authenticate')).toContain(
        `resource_metadata="${baseUrl}/.well-known/oauth-protected-resource/api/mcp"`,
      );
    }
  });

  it('points the app from the MCP endpoint to the sign-in server and its endpoints', async () => {
    const metadata = mcpResourceMetadata(auth);
    expect(metadata).toMatchObject({ resource, authorization_servers: [`${baseUrl}/api/auth`] });

    const response = await oauthProviderAuthServerMetadata(auth)(
      new Request(`${baseUrl}/.well-known/oauth-authorization-server/api/auth`),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      issuer: metadata.authorization_servers[0],
      authorization_endpoint: `${baseUrl}/api/auth/oauth2/authorize`,
      token_endpoint: `${baseUrl}/api/auth/oauth2/token`,
      registration_endpoint: `${baseUrl}/api/auth/oauth2/register`,
      code_challenge_methods_supported: ['S256'],
    });
  });
});

describe('rate limits for AI apps (#48)', () => {
  let connection: DatabaseConnection;
  let auth: BetterAuth;

  beforeAll(async () => {
    connection = await createTestDatabase();
    auth = createBetterAuth({
      db: connection.db,
      email: { send: () => Promise.resolve() },
      secret: 'x'.repeat(32),
      baseUrl,
    });
  });

  afterAll(async () => {
    await connection.close();
  });

  const post = (path: string, body: unknown, ip: string) =>
    auth.handler(
      new Request(`${baseUrl}/api/auth${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: baseUrl, 'x-forwarded-for': ip },
        body: JSON.stringify(body),
      }),
    );

  const registration = {
    client_name: 'Claude',
    redirect_uris: [callback],
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  };

  it('lets one IP address register 20 apps an hour', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) {
      statuses.push((await post('/oauth2/register', registration, '203.0.113.7')).status);
    }
    expect(statuses.slice(0, 20).every((status) => status === 201)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    expect((await post('/oauth2/register', registration, '203.0.113.8')).status).toBe(201);
  });

  it('lets one IP address ask for 60 tokens a minute', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++) {
      const body = { grant_type: 'refresh_token', refresh_token: 'nope', client_id: 'nope' };
      statuses.push((await post('/oauth2/token', body, '198.51.100.4')).status);
    }
    expect(statuses.slice(0, 60).every((status) => status !== 429)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});

// @vitest-environment node
import { completeOnboarding, schema } from '@kickoff/db';
import { createTestDatabase } from '@kickoff/db/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createBetterAuth, endSession, readCurrentUser } from './better-auth.ts';

import type { BetterAuth } from './better-auth.ts';
import type { DatabaseConnection } from '@kickoff/db';
import type { EmailMessage } from '@kickoff/email';

const baseUrl = 'https://kickoff.test';

describe('Better Auth adapter', () => {
  let connection: DatabaseConnection;
  let auth: BetterAuth;
  let limited: BetterAuth;
  const sent: EmailMessage[] = [];
  const email = { send: (message: EmailMessage) => Promise.resolve(void sent.push(message)) };

  beforeAll(async () => {
    connection = await createTestDatabase();
    const options = { db: connection.db, email, secret: 'x'.repeat(32), baseUrl };
    auth = createBetterAuth({ ...options, rateLimit: false });
    limited = createBetterAuth(options);
  });

  afterAll(async () => {
    await connection.close();
  });

  beforeEach(() => {
    sent.length = 0;
  });

  const post = (instance: BetterAuth, path: string, body: unknown, headers: HeadersInit = {}) =>
    instance.handler(
      new Request(`${baseUrl}/api/auth${path}`, {
        method: 'POST',
        headers: new Headers([
          ['content-type', 'application/json'],
          ['origin', baseUrl],
          ...new Headers(headers),
        ]),
        body: JSON.stringify(body),
      }),
    );

  const requestCode = (address: string, instance = auth, headers: HeadersInit = {}) =>
    post(
      instance,
      '/email-otp/send-verification-otp',
      { email: address, type: 'sign-in' },
      headers,
    );

  const lastCode = () => /is (\d{6})/.exec(sent.at(-1)?.text ?? '')?.[1] ?? '';

  const signIn = (address: string, otp: string) =>
    post(auth, '/sign-in/email-otp', { email: address, otp });

  const sessionCookie = (response: Response) =>
    response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(';')[0])
      .join('; ');

  it('emails a 6-digit code with a link that carries it in the fragment', async () => {
    const response = await requestCode('new.player@example.com');

    expect(response.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe('new.player@example.com');
    expect(lastCode()).toMatch(/^\d{6}$/);
    expect(sent[0]?.text).toContain(
      `${baseUrl}/sign-in/code#email=new.player%40example.com&code=${lastCode()}`,
    );
  });

  it('stores the code hashed, never in plain text', async () => {
    await requestCode('hash.check@example.com');
    const rows = await connection.db.select().from(schema.verifications);
    expect(rows.some((row) => row.value.includes(lastCode()))).toBe(false);
  });

  it('creates the account on first sign-in, with a starting name and not yet onboarded', async () => {
    await requestCode('Amir.D@Example.com');
    const response = await signIn('Amir.D@Example.com', lastCode());
    expect(response.status).toBe(200);

    const user = await readCurrentUser(auth, new Headers({ cookie: sessionCookie(response) }));
    expect(user).toMatchObject({
      name: 'amir.d',
      email: 'amir.d@example.com',
      timeZone: 'UTC',
      onboarded: false,
    });
  });

  it('signs in a player whose account exists but whose email is not verified yet', async () => {
    // Accounts made outside sign-in (seed data, imported players) start unverified. Better Auth
    // then takes a lock row in verifications whose id it derives from a hash, so the ids it
    // derives must fit our uuid column.
    await connection.db
      .insert(schema.users)
      .values({ name: 'Seeded', email: 'seeded@example.com', emailVerified: false });

    await requestCode('seeded@example.com');
    const response = await signIn('seeded@example.com', lastCode());

    expect(response.status).toBe(200);
    const user = await readCurrentUser(auth, new Headers({ cookie: sessionCookie(response) }));
    expect(user).toMatchObject({ email: 'seeded@example.com' });
  });

  it('sets a secure, HTTP-only, same-site session cookie', async () => {
    await requestCode('cookie@example.com');
    const response = await signIn('cookie@example.com', lastCode());
    const cookie = response.headers.getSetCookie().find((c) => c.includes('session_token'));

    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Secure/i);
  });

  it('rejects a wrong code, and stops after three wrong tries', async () => {
    await requestCode('guess@example.com');
    const wrong = lastCode() === '000000' ? '111111' : '000000';

    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await signIn('guess@example.com', wrong)).status).toBe(400);
    }
    const blocked = await signIn('guess@example.com', lastCode());
    expect(blocked.status).not.toBe(200);
  });

  it('refuses requests from another site that carry the session cookie (CSRF)', async () => {
    await requestCode('csrf@example.com');
    const cookie = sessionCookie(await signIn('csrf@example.com', lastCode()));
    sent.length = 0;

    const response = await post(auth, '/sign-out', {}, { cookie, origin: 'https://evil.test' });

    expect(response.status).toBe(403);
    await expect(readCurrentUser(auth, new Headers({ cookie }))).resolves.not.toBeNull();
  });

  it('limits how often codes can be requested', async () => {
    const headers = { 'x-forwarded-for': '203.0.113.7' };
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await requestCode('spam@example.com', limited, headers)).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it('signs out by deleting the session', async () => {
    await requestCode('leaving@example.com');
    const cookie = sessionCookie(await signIn('leaving@example.com', lastCode()));
    const headers = new Headers({ cookie, origin: baseUrl });

    await endSession(auth, headers);

    await expect(readCurrentUser(auth, headers)).resolves.toBeNull();
  });

  it('reports a finished welcome step as onboarded', async () => {
    await requestCode('done@example.com');
    const headers = new Headers({
      cookie: sessionCookie(await signIn('done@example.com', lastCode())),
    });
    const before = await readCurrentUser(auth, headers);
    await completeOnboarding(connection.db, {
      userId: before?.id ?? '',
      name: 'Done',
      timeZone: 'Europe/London',
      now: new Date(),
    });

    const user = await readCurrentUser(auth, headers);
    expect(user).toMatchObject({ name: 'Done', onboarded: true, timeZone: 'Europe/London' });
  });
});

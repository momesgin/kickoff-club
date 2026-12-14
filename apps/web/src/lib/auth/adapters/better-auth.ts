import { oauthProvider } from '@better-auth/oauth-provider';
import { schema } from '@kickoff/db';
import { signInCodeEmail } from '@kickoff/email';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP, jwt } from 'better-auth/plugins';

import { initialName } from '../session.ts';

import type { CurrentUser } from '../session.ts';
import type { Database } from '@kickoff/db';
import type { EmailSender } from '@kickoff/email';

export interface AuthOptions {
  readonly db: Database;
  readonly email: EmailSender;
  readonly secret: string;
  readonly baseUrl: string;
  /** Other origins (besides `baseUrl`) allowed to send sign-in requests, e.g. a preview's address. */
  readonly trustedOrigins?: readonly string[];
  readonly google?: { readonly clientId: string; readonly clientSecret: string } | undefined;
  /** Rate limits are on in production (previews included), and off in local dev and unit tests. */
  readonly rateLimit?: boolean;
}

/** The address of the MCP endpoint: what an AI app's access token is for (its audience). */
export const mcpResource = (baseUrl: string) => new URL('/api/mcp', baseUrl).href;

/** How long an email code works. Short, because it is all that stands between a stranger and an account. */
export const codeLifetimeSeconds = 5 * 60;

const day = 60 * 60 * 24;

/**
 * Configures Better Auth (ADR 0009). This file is the only place that knows about it: the rest
 * of the app uses the functions in `lib/auth/server.ts` and `lib/auth/client.ts`.
 */
export const createBetterAuth = ({
  db,
  email,
  secret,
  baseUrl,
  trustedOrigins = [],
  google,
  rateLimit = true,
}: AuthOptions) =>
  betterAuth({
    secret,
    baseURL: baseUrl,
    trustedOrigins: [...trustedOrigins],
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
        rateLimit: schema.rateLimits,
        // OAuth for AI apps such as Claude (#48).
        jwks: schema.jwks,
        oauthClient: schema.oauthClients,
        oauthResource: schema.oauthResources,
        oauthClientResource: schema.oauthClientResources,
        oauthRefreshToken: schema.oauthRefreshTokens,
        oauthAccessToken: schema.oauthAccessTokens,
        oauthConsent: schema.oauthConsents,
        oauthClientAssertion: schema.oauthClientAssertions,
      },
    }),
    // Every id column is a uuid. "uuid" (not false, which leaves it to the database default)
    // also makes the ids Better Auth derives from hashes, such as the lock it takes when an
    // unverified account signs in, come out as uuids instead of base64 that Postgres rejects.
    advanced: {
      database: { generateId: 'uuid' },
      // CSRF: refuse cookie-carrying requests from other origins. On by default, except that the
      // library turns it off when NODE_ENV is "test"; set it explicitly so tests check the real thing.
      disableOriginCheck: false,
    },
    telemetry: { enabled: false },
    // The jwt plugin's own /token route would hand out session tokens signed with the same key as
    // AI apps' access tokens. Apps get their tokens from /oauth2/token instead.
    disabledPaths: ['/token'],

    user: {
      additionalFields: {
        // Owned by the app (the welcome step writes them), never by sign-in requests.
        timeZone: { type: 'string', required: false, input: false },
        onboardedAt: { type: 'date', required: false, input: false },
      },
    },

    session: {
      expiresIn: 30 * day,
      // Extend a session at most once a day while it's in use.
      updateAge: day,
    },

    socialProviders: google
      ? {
          google: {
            clientId: google.clientId,
            clientSecret: google.clientSecret,
            // Let people with several Google accounts choose which one.
            prompt: 'select_account',
          },
        }
      : {},

    // Counters live in Postgres so every server instance shares them.
    rateLimit: {
      enabled: rateLimit,
      storage: 'database',
      window: 60,
      max: 100,
      customRules: {
        // Each code is an email we pay for and a chance to spam someone's inbox: at most 5 per
        // IP address every 10 minutes. Checking codes keeps the plugin's default (3 a minute),
        // on top of the 3 wrong tries each code allows.
        '/email-otp/send-verification-otp': { window: 10 * 60, max: 5 },
        // AI apps (#48). Anyone can register an app without signing in, so cap it per IP. Apps
        // connected through claude.ai all register and fetch tokens from Claude's servers, so
        // both stay loose; each app's calls to the MCP endpoint have their own, tighter limit.
        '/oauth2/register': { window: 60 * 60, max: 20 },
        '/oauth2/token': { window: 60, max: 60 },
      },
    },

    databaseHooks: {
      user: {
        create: {
          // Every account needs a display name (the database insists). Start from the Google
          // name or the email; the welcome step lets the person change it.
          before: (user) =>
            Promise.resolve({
              data: {
                ...user,
                name: initialName(user.name, user.email),
                email: user.email.toLowerCase(),
              },
            }),
        },
      },
    },

    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: codeLifetimeSeconds,
        allowedAttempts: 3,
        // Codes are stored hashed, so a database leak doesn't hand out working codes.
        storeOTP: 'hashed',
        sendVerificationOTP: async ({ email: to, otp }) => {
          const link = `${baseUrl}/sign-in/code#${new URLSearchParams({ email: to, code: otp }).toString()}`;
          await email.send(
            signInCodeEmail({ to, code: otp, link, expiresInMinutes: codeLifetimeSeconds / 60 }),
          );
        },
      }),
      // Signs AI apps' access tokens. Its keys live in the jwks table, the private key encrypted.
      jwt({ disableSettingJwtHeader: true }),
      // Lets an AI app such as Claude ask a person for access and call the MCP endpoint as them
      // (#48). Apps register themselves (RFC 7591), as MCP clients expect; nothing is shared
      // until the person approves on the consent page, and they can disconnect it later.
      oauthProvider({
        loginPage: '/sign-in',
        consentPage: '/connect',
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Claude Code and desktop apps register a localhost or custom-scheme callback.
        clientRegistrationDefaultApplicationType: 'infer',
        resources: [{ identifier: mcpResource(baseUrl), name: 'Kickoff Club MCP' }],
        clientRegistrationDefaultResources: [mcpResource(baseUrl)],
      }),
      // Lets server actions set the session cookie. Must be the last plugin.
      nextCookies(),
    ],
  });

export type BetterAuth = ReturnType<typeof createBetterAuth>;

/** Reads the session for a request's headers and maps it to the app's own user type. */
export const readCurrentUser = async (
  auth: BetterAuth,
  headers: Headers,
): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers });
  if (!session) return null;
  const { user } = session;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    timeZone: user.timeZone ?? 'UTC',
    onboarded: user.onboardedAt instanceof Date,
  };
};

/** Ends the session for a request's headers. */
export const endSession = async (auth: BetterAuth, headers: Headers): Promise<void> => {
  await auth.api.signOut({ headers });
};

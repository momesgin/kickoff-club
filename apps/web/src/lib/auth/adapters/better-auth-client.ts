import { oauthProviderClient } from '@better-auth/oauth-provider/client';
import { createAuthClient } from 'better-auth/client';
import { emailOTPClient } from 'better-auth/client/plugins';

// Browser side of Better Auth. Same origin, so no base URL is needed. On a page an AI app sent
// the person to (#48), the OAuth plugin adds the app's signed request to each call, so signing
// in or answering carries on to the app.
const client = createAuthClient({ plugins: [emailOTPClient(), oauthProviderClient()] });

/** What went wrong, in words a person can act on. Never echoes the library's raw message. */
export type AuthFailure =
  'too-many-requests' | 'invalid-code' | 'too-many-attempts' | 'expired' | 'unknown';

export type AuthResult =
  /** `leaving`: the library is taking the person on to an AI app's next step (#48). */
  { ok: true; leaving?: boolean } | { ok: false; reason: AuthFailure };

/** Whether the answer sends the browser on: Better Auth's client follows `{ redirect, url }`. */
const isLeaving = (data: unknown) =>
  typeof data === 'object' && data !== null && 'redirect' in data && data.redirect === true;

const failure = (error: { status?: number; code?: string } | null): AuthResult => {
  if (!error) return { ok: true };
  if (error.status === 429) return { ok: false, reason: 'too-many-requests' };
  switch (error.code) {
    case 'INVALID_OTP':
      return { ok: false, reason: 'invalid-code' };
    case 'TOO_MANY_ATTEMPTS':
      return { ok: false, reason: 'too-many-attempts' };
    case 'OTP_EXPIRED':
      return { ok: false, reason: 'expired' };
    default:
      return { ok: false, reason: 'unknown' };
  }
};

export const requestEmailCode = async (email: string): Promise<AuthResult> => {
  const { error } = await client.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
  return failure(error);
};

export const verifyEmailCode = async (email: string, code: string): Promise<AuthResult> => {
  const { data, error } = await client.signIn.emailOtp({ email, otp: code });
  return error ? failure(error) : { ok: true, leaving: isLeaving(data) };
};

/** Answers an AI app's request for access (#48); the library then sends the browser on. */
export const answerAppRequest = async (accept: boolean): Promise<AuthResult> => {
  const { error } = await client.oauth2.consent({ accept });
  return failure(error);
};

/** Leaves for Google's sign-in page and comes back to `callbackPath`. */
export const signInWithGoogle = async (callbackPath: string): Promise<AuthResult> => {
  const { error } = await client.signIn.social({ provider: 'google', callbackURL: callbackPath });
  return failure(error);
};

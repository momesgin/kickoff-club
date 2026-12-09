import { createAuthClient } from 'better-auth/client';
import { emailOTPClient } from 'better-auth/client/plugins';

// Browser side of Better Auth. Same origin, so no base URL is needed.
const client = createAuthClient({ plugins: [emailOTPClient()] });

/** What went wrong, in words a person can act on. Never echoes the library's raw message. */
export type AuthFailure =
  'too-many-requests' | 'invalid-code' | 'too-many-attempts' | 'expired' | 'unknown';

export type AuthResult = { ok: true } | { ok: false; reason: AuthFailure };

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
  const { error } = await client.signIn.emailOtp({ email, otp: code });
  return failure(error);
};

/** Leaves for Google's sign-in page and comes back to `callbackPath`. */
export const signInWithGoogle = async (callbackPath: string): Promise<AuthResult> => {
  const { error } = await client.signIn.social({ provider: 'google', callbackURL: callbackPath });
  return failure(error);
};

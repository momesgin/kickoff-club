'use client';

import type { AuthFailure } from './adapters/better-auth-client.ts';

// The browser-side auth functions the app uses. The library behind them lives in adapters/.
export {
  answerAppRequest,
  requestEmailCode,
  signInWithGoogle,
  verifyEmailCode,
} from './adapters/better-auth-client.ts';
export type { AuthFailure, AuthResult } from './adapters/better-auth-client.ts';

export const failureMessages: Record<AuthFailure, string> = {
  'too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'invalid-code': "That code doesn't match. Check the latest email and try again.",
  'too-many-attempts': 'Too many wrong codes. Ask for a new one.',
  expired: 'That code has expired. Ask for a new one.',
  unknown: 'Something went wrong. Please try again.',
};

import 'server-only';

import { createConsoleSender, createResendSender } from '@kickoff/email';

import { env } from '../env.ts';

import type { EmailSender } from '@kickoff/email';

/** Resend when a key is set; in development without one, emails print to the terminal. */
export const emailSender = (): EmailSender => {
  const { RESEND_API_KEY, EMAIL_FROM } = env();
  return RESEND_API_KEY
    ? createResendSender({ apiKey: RESEND_API_KEY, from: EMAIL_FROM })
    : createConsoleSender();
};

import { Resend } from 'resend';

import type { EmailMessage, EmailSender } from '../sender.ts';

export interface ResendOptions {
  readonly apiKey: string;
  /** Sender shown to recipients, e.g. `Kickoff Club <picks@example.com>`. */
  readonly from: string;
}

/** Sends through Resend's API. */
export const createResendSender = ({ apiKey, from }: ResendOptions): EmailSender => {
  const resend = new Resend(apiKey);

  return {
    async send({ to, subject, text, html }: EmailMessage) {
      const { error } = await resend.emails.send({ from, to, subject, text, html });
      // Resend returns errors instead of throwing. Don't include the recipient: it's personal data.
      if (error) throw new Error(`Email not sent: ${error.name}: ${error.message}`);
    },
  };
};

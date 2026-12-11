import { Resend } from 'resend';

import { EmailNotSentError } from '../errors.ts';

import type { EmailMessage, EmailSender } from '../sender.ts';

export interface ResendOptions {
  readonly apiKey: string;
  /** Sender shown to recipients, e.g. `Kickoff Club <picks@example.com>`. */
  readonly from: string;
}

/**
 * The domain of a sender like `Kickoff Club <picks@example.com>`, in lower case. Plain string
 * steps, no regular expression: EMAIL_FROM comes from the environment.
 */
const senderDomain = (from: string) => {
  const domain = from.slice(from.lastIndexOf('@') + 1);
  const end = domain.indexOf('>');
  return (end === -1 ? domain : domain.slice(0, end)).trim().toLowerCase();
};

/**
 * What to do about a refusal, for the server logs. Resend's own messages can quote the account
 * owner's address, so the log gets this instead.
 */
const hintFor = (name: string, statusCode: number | null, from: string): string => {
  const domain = senderDomain(from);
  if (domain === 'resend.dev') {
    return (
      'EMAIL_FROM uses Resend’s test sender (resend.dev), which only delivers to the Resend ' +
      'account’s own address. Verify a domain in Resend and set EMAIL_FROM to an address on it'
    );
  }
  if (name === 'invalid_from_address' || (name === 'validation_error' && statusCode === 403)) {
    return `Check that ${domain} is verified in Resend and that EMAIL_FROM is an address on it`;
  }
  if (name === 'missing_api_key' || name === 'invalid_api_key' || name === 'restricted_api_key') {
    return 'Check RESEND_API_KEY: it must be a Resend API key with permission to send';
  }
  if (name.endsWith('quota_exceeded') || name === 'rate_limit_exceeded') {
    return 'Resend’s sending limit was reached';
  }
  return '';
};

/** Sends through Resend's API. */
export const createResendSender = ({ apiKey, from }: ResendOptions): EmailSender => {
  const resend = new Resend(apiKey);

  return {
    async send({ to, subject, text, html }: EmailMessage) {
      const { error } = await resend.emails.send({ from, to, subject, text, html });
      // Resend returns errors instead of throwing. Don't include the recipient: it's personal data.
      if (error) {
        throw new EmailNotSentError(
          error.name,
          error.statusCode,
          hintFor(error.name, error.statusCode, from),
        );
      }
    },
  };
};

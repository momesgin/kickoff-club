import { beforeEach, describe, expect, it, vi } from 'vitest';

import { describeEmailError, EmailNotSentError } from '../errors.ts';
import { createResendSender } from './resend.ts';

const send = vi.fn();
vi.mock('resend', () => ({
  Resend: class {
    emails = { send };
  },
}));

const message = { to: 'ana@example.com', subject: 'Hi', text: 'Hello', html: '<p>Hello</p>' };

const refusal = (name: string, statusCode: number | null, resendMessage: string) =>
  Promise.resolve({ data: null, error: { name, statusCode, message: resendMessage } });

const failure = async (from: string) => {
  const sender = createResendSender({ apiKey: 're_test', from });
  return sender.send(message).then(
    () => {
      throw new Error('expected the send to fail');
    },
    (error: unknown) => error,
  );
};

describe('createResendSender', () => {
  beforeEach(() => {
    send.mockReset();
  });

  it('sends from the configured address', async () => {
    send.mockResolvedValue({ data: { id: '1' }, error: null });
    await createResendSender({ apiKey: 're_test', from: 'Kickoff Club <hi@kickoff.club>' }).send(
      message,
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ from: 'Kickoff Club <hi@kickoff.club>', to: 'ana@example.com' }),
    );
  });

  it('explains the test sender when Resend only delivers to the account owner', async () => {
    send.mockReturnValue(
      refusal(
        'validation_error',
        403,
        'You can only send testing emails to your own email address (owner@example.com).',
      ),
    );
    const error = await failure('Kickoff Club <onboarding@resend.dev>');

    expect(error).toBeInstanceOf(EmailNotSentError);
    const line = describeEmailError(error);
    expect(line).toMatch(
      /^EmailNotSentError: validation_error \(HTTP 403\)\. EMAIL_FROM uses Resend’s test sender/,
    );
    expect(line).toMatch(/Verify a domain in Resend/);
  });

  it('points at the domain when it is not verified', async () => {
    send.mockReturnValue(
      refusal('validation_error', 403, 'The kickoff.club domain is not verified.'),
    );
    const line = describeEmailError(await failure('hi@Kickoff.Club'));
    expect(line).toMatch(/Check that kickoff\.club is verified in Resend/);
  });

  it('points at the key when Resend rejects it', async () => {
    send.mockReturnValue(refusal('invalid_api_key', 403, 'API key is invalid'));
    expect(describeEmailError(await failure('hi@kickoff.club'))).toMatch(/Check RESEND_API_KEY/);
  });

  it('never logs an address, from the recipient or from Resend’s message', async () => {
    send.mockReturnValue(
      refusal(
        'validation_error',
        403,
        'You can only send testing emails to your own email address (owner@example.com).',
      ),
    );
    const line = describeEmailError(await failure('onboarding@resend.dev'));
    expect(line).not.toMatch(/ana@example\.com|owner@example\.com/);
  });
});

describe('describeEmailError', () => {
  it('gives only the name of any other error, since its message can quote an address', () => {
    expect(describeEmailError(new TypeError('bad address ana@example.com'))).toBe('TypeError');
    expect(describeEmailError('nope')).toBe('unknown error');
  });
});

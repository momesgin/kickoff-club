// @vitest-environment node
import { EmailNotSentError } from '@kickoff/email';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { sendEmailInvites } from './email-invites.ts';

const db = vi.hoisted(() => ({
  addEmailInvites: vi.fn(),
  cancelEmailInvite: vi.fn(),
  consumeRequestLimit: vi.fn(),
  findInviteCode: vi.fn(),
  findPoolInvite: vi.fn(),
  listEmailInvites: vi.fn(),
}));
const send = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('@kickoff/db', () => db);
vi.mock('../db.ts', () => ({ database: () => ({ db: {} }) }));
vi.mock('../email.ts', () => ({ emailSender: () => ({ send }) }));
vi.mock('../../env.ts', () => ({ env: () => ({ appUrl: 'https://kickoff.example' }) }));

const admin = { id: 'u-mo', name: 'Mo' };
const now = new Date('2026-12-11T12:00:00Z');

describe('sendEmailInvites', () => {
  beforeEach(() => {
    db.findInviteCode.mockResolvedValue('ABC123');
    db.findPoolInvite.mockResolvedValue({
      poolName: 'Sunday League',
      competitionName: 'Premier League',
      seasonName: '2026/27',
      roundLabel: 'Matchweek',
      seasonOver: false,
      isPublic: false,
      needsApproval: true,
    });
    db.consumeRequestLimit.mockResolvedValue(true);
    db.addEmailInvites.mockResolvedValue({
      invited: ['ana@example.com', 'ben@example.com'],
      alreadyInvited: [],
      alreadyMembers: [],
    });
    db.listEmailInvites.mockResolvedValue([
      { id: 'i-ana', email: 'ana@example.com' },
      { id: 'i-ben', email: 'ben@example.com' },
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('cancels the invites that failed and logs why, without the addresses', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    send.mockImplementation(({ to }: { to: string }) =>
      to === 'ben@example.com'
        ? Promise.reject(
            new EmailNotSentError('validation_error', 403, 'Verify a domain in Resend'),
          )
        : Promise.resolve(),
    );

    const result = await sendEmailInvites(admin, 'p-1', 'ana@example.com, ben@example.com', now);

    expect(result).toMatchObject({ status: 'sent', sent: 1, failed: 1 });
    expect(db.cancelEmailInvite).toHaveBeenCalledTimes(1);
    expect(db.cancelEmailInvite).toHaveBeenCalledWith({}, { poolId: 'p-1', inviteId: 'i-ben' });
    expect(log).toHaveBeenCalledWith(
      'League invites not sent (1 of 2):',
      'EmailNotSentError: validation_error (HTTP 403). Verify a domain in Resend',
    );
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/@example\.com/);
  });

  it('logs nothing when every invite goes out', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    send.mockResolvedValue(undefined);

    const result = await sendEmailInvites(admin, 'p-1', 'ana@example.com, ben@example.com', now);

    expect(result).toMatchObject({ status: 'sent', sent: 2, failed: 0 });
    expect(db.cancelEmailInvite).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it('sends nothing once the season is over', async () => {
    db.findPoolInvite.mockResolvedValue({ poolName: 'Sunday League', seasonOver: true });

    const result = await sendEmailInvites(admin, 'p-1', 'ana@example.com', now);

    expect(result).toEqual({
      status: 'invalid',
      reason: 'The season is over, so the league can’t take new players.',
    });
    expect(db.addEmailInvites).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});

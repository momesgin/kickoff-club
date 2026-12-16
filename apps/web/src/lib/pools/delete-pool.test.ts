// @vitest-environment node
import { EmailNotSentError } from '@kickoff/email';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { deletePoolAndTellPlayers } from './delete-pool.ts';

const db = vi.hoisted(() => ({ deletePool: vi.fn() }));
interface Sent {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}
const send = vi.hoisted(() => vi.fn<(message: Sent) => Promise<void>>());

vi.mock('server-only', () => ({}));
vi.mock('@kickoff/db', () => db);
vi.mock('../db.ts', () => ({ database: () => ({ db: {} }) }));
vi.mock('../email.ts', () => ({ emailSender: () => ({ send }) }));
vi.mock('../../env.ts', () => ({ env: () => ({ appUrl: 'https://kickoff.example' }) }));

const admin = { id: 'u-mo', name: 'Mo' };
const deleted = {
  deleted: true,
  poolName: 'Office League',
  competitionName: 'Premier League',
  seasonName: '2026/27',
  roundLabel: 'Matchweek',
  tableSize: 0,
  leaders: null,
  players: [
    { userId: 'u-mo', name: 'Mo', email: 'mo@example.com', standing: null },
    { userId: 'u-sara', name: 'Sara', email: 'sara@example.com', standing: null },
  ],
};

describe('deletePoolAndTellPlayers', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('emails every player once the league is deleted', async () => {
    db.deletePool.mockResolvedValue(deleted);

    expect(await deletePoolAndTellPlayers(admin, 'pool-1')).toBe(true);

    expect(db.deletePool).toHaveBeenCalledWith({}, { poolId: 'pool-1', userId: 'u-mo' });
    const sent = send.mock.calls.map(([message]) => message);
    expect(sent.map((message) => [message.to, message.subject])).toEqual([
      ['mo@example.com', 'You deleted Office League'],
      ['sara@example.com', 'Office League was deleted'],
    ]);
    expect(sent[1]?.text).toContain('Your leagues: https://kickoff.example/leagues');
  });

  it('sends nothing when the league was not deleted', async () => {
    db.deletePool.mockResolvedValue({ deleted: false });

    expect(await deletePoolAndTellPlayers(admin, 'pool-1')).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the league deleted when an email fails', async () => {
    db.deletePool.mockResolvedValue(deleted);
    send.mockRejectedValueOnce(
      new EmailNotSentError('rate_limit_exceeded', 429, 'Wait and try again.'),
    );
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(await deletePoolAndTellPlayers(admin, 'pool-1')).toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledOnce();
    expect(String(log.mock.calls[0]?.[0])).toContain('1 of 2');
  });
});

// @vitest-environment node
import { EmailNotSentError } from '@kickoff/email';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { nextSeasonOffer, startNextSeasonAndTellPlayers } from './next-season.ts';

const db = vi.hoisted(() => ({
  countCarriedPlayers: vi.fn(),
  findNextSeason: vi.fn(),
  findNextSeasonPool: vi.fn(),
  startNextSeason: vi.fn(),
}));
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
const pool = { poolId: 'pool-1', poolName: 'Office League' };
const now = new Date('2027-07-01T12:00:00Z');
const started = {
  status: 'started',
  poolId: 'pool-2',
  seasonName: '2027/28',
  players: [{ email: 'sara@example.com' }, { email: 'kim@example.com' }],
};

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('nextSeasonOffer', () => {
  it('links to the next season once it is started, for everyone who runs the league', async () => {
    db.findNextSeasonPool.mockResolvedValue({ poolId: 'pool-2', seasonName: '2027/28' });

    expect(await nextSeasonOffer('pool-1', false, now)).toEqual({
      kind: 'started',
      poolId: 'pool-2',
      seasonName: '2027/28',
    });
  });

  it('offers the admin the next season once its fixtures are out', async () => {
    db.findNextSeasonPool.mockResolvedValue(undefined);
    db.findNextSeason.mockResolvedValue({ seasonId: 's2', seasonName: '2027/28' });
    db.countCarriedPlayers.mockResolvedValue(12);

    expect(await nextSeasonOffer('pool-1', true, now)).toEqual({
      kind: 'ready',
      seasonName: '2027/28',
      players: 12,
    });
    expect(db.findNextSeason).toHaveBeenCalledWith({}, 'pool-1', '2027-07-01');
  });

  it('offers nothing to a co-admin, or before the fixtures are out', async () => {
    db.findNextSeasonPool.mockResolvedValue(undefined);
    db.findNextSeason.mockResolvedValue(undefined);

    expect(await nextSeasonOffer('pool-1', false, now)).toEqual({ kind: 'none' });
    expect(await nextSeasonOffer('pool-1', true, now)).toEqual({ kind: 'none' });
  });
});

describe('startNextSeasonAndTellPlayers', () => {
  it('emails each player carried over once the new league is made', async () => {
    db.startNextSeason.mockResolvedValue(started);

    expect(await startNextSeasonAndTellPlayers(admin, pool)).toBe(started);

    expect(db.startNextSeason).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ poolId: 'pool-1', adminId: 'u-mo' }),
    );
    const sent = send.mock.calls.map(([message]) => message);
    expect(sent.map((message) => [message.to, message.subject])).toEqual([
      ['sara@example.com', 'Office League is back for 2027/28'],
      ['kim@example.com', 'Office League is back for 2027/28'],
    ]);
    expect(sent[0]?.text).toContain('Open Office League: https://kickoff.example/leagues/pool-2');
    expect(sent[0]?.text).toContain(
      'Leave the league: https://kickoff.example/leagues/pool-2/leave',
    );
  });

  it('sends nothing when the season was not started', async () => {
    db.startNextSeason.mockResolvedValue({ status: 'already-started', poolId: 'pool-2' });

    expect(await startNextSeasonAndTellPlayers(admin, pool)).toEqual({
      status: 'already-started',
      poolId: 'pool-2',
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the new league when an email fails', async () => {
    db.startNextSeason.mockResolvedValue(started);
    send.mockRejectedValueOnce(
      new EmailNotSentError('rate_limit_exceeded', 429, 'Wait and try again.'),
    );
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect((await startNextSeasonAndTellPlayers(admin, pool)).status).toBe('started');
    expect(send).toHaveBeenCalledTimes(2);
    expect(String(log.mock.calls[0]?.[0])).toContain('1 of 2');
  });
});

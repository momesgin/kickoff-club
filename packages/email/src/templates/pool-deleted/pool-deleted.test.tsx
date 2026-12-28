import { describe, expect, it } from 'vitest';

import { poolDeletedEmail } from './pool-deleted.tsx';

import type { PoolDeletedInput } from './pool-deleted.tsx';

const input: PoolDeletedInput = {
  to: 'sara@example.com',
  poolName: 'Office League',
  deletedBy: 'Mo',
  roundWord: 'matchweek',
  standing: {
    place: '3rd',
    shared: false,
    tableSize: 12,
    points: 41,
    correct: 63,
    exact: null,
    picks: 150,
    rounds: 15,
  },
  leaders: { names: ['Kim'], points: 52 },
  poolsUrl: 'https://kickoff.test/leagues',
};

describe('poolDeletedEmail', () => {
  it('says who deleted the league and how the reader’s season went', async () => {
    const email = await poolDeletedEmail(input);

    expect(email.subject).toBe('Office League was deleted');
    expect(email.text).toBe(
      [
        'Mo deleted Office League, so it’s gone from Kickoff Club for every player. Here’s how your season went.',
        '',
        'You finished 3rd of 12 with 41 points.',
        'You got 63 of 150 picks right over 15 matchweeks.',
        'Kim finished first with 52 points.',
        '',
        'Your leagues: https://kickoff.test/leagues',
        '',
        'You got this email because you played in this league. Your other leagues and your account stay as they are.',
        '',
        'Privacy: https://kickoff.test/privacy',
      ].join('\n'),
    );
    expect(email.html).toContain('href="https://kickoff.test/leagues"');
    await expect(email.html).toMatchFileSnapshot('__snapshots__/pool-deleted.html');
  });

  it('speaks to the admin who deleted it', async () => {
    const email = await poolDeletedEmail({ ...input, to: 'mo@example.com', deletedBy: null });

    expect(email.subject).toBe('You deleted Office League');
    expect(email.text).toContain('Office League is gone from Kickoff Club for every player.');
  });

  it('says a shared place and names everyone who shared first', async () => {
    const email = await poolDeletedEmail({
      ...input,
      standing: {
        place: '1st',
        shared: true,
        tableSize: 3,
        points: 1,
        correct: 1,
        exact: null,
        picks: 1,
        rounds: 1,
      },
      leaders: { names: ['Ali', 'Kim', 'Sara'], points: 1 },
    });

    expect(email.text).toContain('You finished joint 1st of 3 with 1 point.');
    expect(email.text).toContain('You got 1 of 1 pick right over 1 matchweek.');
    expect(email.text).toContain('Ali, Kim and Sara shared first place with 1 point.');
  });

  it('leaves out the first-place line when there is no one else to name', async () => {
    const email = await poolDeletedEmail({ ...input, leaders: null });

    expect(email.text).not.toContain('first');
  });

  it('has no recap before the first reveal', async () => {
    const email = await poolDeletedEmail({ ...input, standing: null, leaders: null });

    expect(email.text).toContain(
      'No matchweek had been revealed yet, so there’s no table to share.',
    );
    expect(email.text).not.toContain('You finished');
  });
});

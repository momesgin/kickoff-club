import { describe, expect, it } from 'vitest';

import { seasonOverEmail } from './season-over.tsx';

import type { SeasonOverInput } from './season-over.tsx';

const standing = {
  place: '3rd',
  shared: false,
  tableSize: 12,
  points: 71,
  correct: 142,
  exact: null,
  picks: 380,
  rounds: 38,
};

const input: SeasonOverInput = {
  to: 'sara@example.com',
  poolName: 'Office League',
  seasonName: '2026/27',
  roundWord: 'matchweek',
  standing,
  leaders: { names: ['Kim'], points: 84 },
  tableUrl: 'https://kickoff.test/leagues/p1/table',
  settingsUrl: 'https://kickoff.test/profile',
};

describe('seasonOverEmail', () => {
  it('says the season is over, how the reader did and who won', async () => {
    const email = await seasonOverEmail(input);

    expect(email.subject).toBe('The 2026/27 season of Office League is over');
    expect(email.text).toBe(
      [
        'The last matchweek is played and the final table is in. Here’s how your season went.',
        '',
        'You finished 3rd of 12 with 71 points.',
        'You got 142 of 380 picks right over 38 matchweeks.',
        'Kim finished first with 84 points.',
        '',
        'Final table: https://kickoff.test/leagues/p1/table',
        '',
        'You got this email because Matchweek recap is on. Change it in Settings: https://kickoff.test/profile',
      ].join('\n'),
    );
    expect(email.html).toContain('href="https://kickoff.test/leagues/p1/table"');
    expect(email.html).toContain('href="https://kickoff.test/profile"');
    await expect(email.html).toMatchFileSnapshot('__snapshots__/season-over.html');
  });

  it('says a shared first place without naming the reader twice', async () => {
    const email = await seasonOverEmail({
      ...input,
      standing: { ...standing, place: '1st', shared: true, points: 84 },
      leaders: null,
    });

    expect(email.text).toContain('You finished joint 1st of 12 with 84 points.');
    expect(email.text).not.toContain('finished first');
  });

  it('leaves the recap out for a player with no place on the table', async () => {
    const email = await seasonOverEmail({ ...input, standing: null, leaders: null });

    expect(email.text).not.toContain('You finished');
    expect(email.text).not.toContain('how your season went');
  });

  it('counts exact scores in a score league', async () => {
    const email = await seasonOverEmail({ ...input, standing: { ...standing, exact: 9 } });

    expect(email.text).toContain(
      'You got 142 of 380 picks right over 38 matchweeks, 9 with the exact score.',
    );
  });
});

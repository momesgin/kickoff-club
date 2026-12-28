import { describe, expect, it } from 'vitest';

import { newSeasonEmail } from './new-season.tsx';

describe('newSeasonEmail', () => {
  it('says the new season started, with a link to the league and how to leave', async () => {
    const email = await newSeasonEmail({
      to: 'sara@example.com',
      adminName: 'Mo',
      poolName: 'Office League',
      seasonName: '2027/28',
      poolUrl: 'https://kickoff.test/leagues/p2',
      leaveUrl: 'https://kickoff.test/leagues/p2/leave',
    });

    expect(email.subject).toBe('Office League is back for 2027/28');
    expect(email.text).toBe(
      [
        'Mo started the 2027/28 season of Office League, and you’re in. Picks, points and the table start fresh.',
        '',
        'Open Office League: https://kickoff.test/leagues/p2',
        '',
        'Not playing this season? Leave the league: https://kickoff.test/leagues/p2/leave',
        '',
        'You got this email because you played in Office League last season.',
        '',
        'Privacy: https://kickoff.test/privacy',
      ].join('\n'),
    );
    expect(email.html).toContain('href="https://kickoff.test/leagues/p2"');
    expect(email.html).toContain('href="https://kickoff.test/leagues/p2/leave"');
    await expect(email.html).toMatchFileSnapshot('__snapshots__/new-season.html');
  });
});

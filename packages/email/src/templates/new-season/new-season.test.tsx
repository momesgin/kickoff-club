import { describe, expect, it } from 'vitest';

import { newSeasonEmail } from './new-season.tsx';

describe('newSeasonEmail', () => {
  it('says the new season started, with a link to the pool and how to leave', async () => {
    const email = await newSeasonEmail({
      to: 'sara@example.com',
      adminName: 'Mo',
      poolName: 'Office League',
      seasonName: '2027/28',
      poolUrl: 'https://kickoff.test/pools/p2',
    });

    expect(email.subject).toBe('Office League is back for 2027/28');
    expect(email.text).toBe(
      [
        'Mo started the 2027/28 season of Office League, and you’re in. Picks, points and the table start fresh.',
        '',
        'Open Office League: https://kickoff.test/pools/p2',
        '',
        'Not playing this season? Ask Mo to take you out of the pool.',
        '',
        'You got this email because you played in Office League last season.',
      ].join('\n'),
    );
    expect(email.html).toContain('href="https://kickoff.test/pools/p2"');
    await expect(email.html).toMatchFileSnapshot('__snapshots__/new-season.html');
  });
});

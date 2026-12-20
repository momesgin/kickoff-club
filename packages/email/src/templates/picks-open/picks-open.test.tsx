import { describe, expect, it } from 'vitest';

import { picksOpenEmail } from './picks-open.tsx';

import type { PicksOpenInput } from './picks-open.tsx';

const input: PicksOpenInput = {
  to: 'mo@example.com',
  poolName: 'Friday Five-a-side',
  roundTitle: 'Matchweek 15',
  revealAlert: true,
  resultsUrl: 'https://kickoff.test/results/15',
  settingsUrl: 'https://kickoff.test/profile',
  groups: [
    {
      label: 'Sat 13 Dec · 12:30',
      matches: [
        { home: 'Chelsea', away: 'Everton', pick: 'home' },
        { home: 'Bournemouth', away: 'Fulham', pick: null, note: 'Postponed' },
      ],
    },
    {
      label: 'Sun 14 Dec · 16:30',
      matches: [
        { home: 'Liverpool', away: 'Man Utd', pick: 'draw' },
        { home: 'Leeds', away: 'Brentford', pick: null },
      ],
    },
  ],
};

describe('picksOpenEmail', () => {
  it('lists your picks and links to everyone’s', async () => {
    const email = await picksOpenEmail(input);

    expect(email.subject).toBe('Matchweek 15 picks are open');
    expect(email.text).toContain(
      'Everyone’s Matchweek 15 picks in Friday Five-a-side are open. You picked 2 of 3:',
    );
    expect(email.text).toContain('- Chelsea v Everton: You picked Chelsea');
    expect(email.text).toContain('- Liverpool v Man Utd: You picked a draw');
    expect(email.text).toContain('- Leeds v Brentford: No pick');
    expect(email.text).toContain('See everyone’s picks: https://kickoff.test/results/15');
    expect(email.text).toContain('because pick receipts and reveal alerts are on');
    expect(email.html).toContain('✓ Chelsea');
    expect(email.html).toContain('href="https://kickoff.test/results/15"');
    await expect(email.html).toMatchFileSnapshot('__snapshots__/picks-open.html');
  });

  it('is a short alert without your picks when receipts are off', async () => {
    const { groups: _groups, ...alertOnly } = input;
    const email = await picksOpenEmail(alertOnly);

    expect(email.text).toContain('Everyone’s Matchweek 15 picks in Friday Five-a-side are open.');
    expect(email.text).not.toContain('You picked');
    expect(email.text).toContain('because reveal alerts are on');
  });

  it('says receipts alone when reveal alerts are off', async () => {
    const email = await picksOpenEmail({ ...input, revealAlert: false });
    expect(email.text).toContain('because pick receipts are on');
  });

  it('shows the typed score in a score league', async () => {
    const email = await picksOpenEmail({
      ...input,
      groups: [
        {
          label: 'Sat 13 Dec · 12:30',
          matches: [
            { home: 'Chelsea', away: 'Everton', pick: 'home', score: { home: 2, away: 1 } },
          ],
        },
      ],
    });

    expect(email.text).toContain('- Chelsea v Everton: You picked Chelsea 2–1 Everton');
    expect(email.html).toContain('2 – 1');
  });
});

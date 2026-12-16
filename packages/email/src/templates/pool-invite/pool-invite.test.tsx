import { describe, expect, it } from 'vitest';

import { poolInviteEmail } from './pool-invite.tsx';

describe('poolInviteEmail', () => {
  it('says who invited you, to what, and links to the league', async () => {
    const email = await poolInviteEmail({
      to: 'dan@example.com',
      inviterName: 'Kaveh',
      poolName: 'Office League',
      competition: 'Premier League 2026/27',
      roundWord: 'matchweek',
      joinUrl: 'https://kickoff.test/join/abc',
    });

    expect(email.subject).toBe('Kaveh invited you to Office League');
    expect(email.text).toContain(
      'Kaveh invited you to Office League, a Premier League 2026/27 picks league on Kickoff Club.',
    );
    expect(email.text).toContain('Join Office League: https://kickoff.test/join/abc');
    expect(email.text).toContain('you’re in straight away');
    expect(email.html).toContain('href="https://kickoff.test/join/abc"');
    await expect(email.html).toMatchFileSnapshot('__snapshots__/pool-invite.html');
  });
});

import { describe, expect, it } from 'vitest';

import { pickReceiptEmail } from './pick-receipt.tsx';

import type { PickReceiptInput, ReceiptPick } from './pick-receipt.tsx';

const receipt = (picks: readonly ReceiptPick[]): PickReceiptInput => ({
  to: 'mo@example.com',
  poolName: 'Friday Five-a-side',
  roundTitle: 'Matchweek 15',
  deadline: 'Sat 13 Dec · 12:30',
  picksUrl: 'https://kickoff.test/picks',
  settingsUrl: 'https://kickoff.test/profile',
  groups: [
    {
      label: 'Sat 13 Dec · 12:30',
      matches: [
        { home: 'Chelsea', away: 'Everton', pick: picks[0] ?? null },
        { home: 'Bournemouth', away: 'Fulham', pick: null, note: 'Postponed' },
      ],
    },
    {
      label: 'Sun 14 Dec · 16:30',
      matches: [
        { home: 'Liverpool', away: 'Man Utd', pick: picks[1] ?? null },
        { home: 'Leeds', away: 'Brentford', pick: picks[2] ?? null },
      ],
    },
  ],
});

describe('pickReceiptEmail', () => {
  it('lists every pick, one match per row, home first', async () => {
    const email = await pickReceiptEmail(receipt(['home', 'draw', 'away']));

    expect(email.subject).toBe('Your Matchweek 15 picks');
    expect(email.text).toContain('- Chelsea v Everton: You picked Chelsea');
    expect(email.text).toContain('- Liverpool v Man Utd: You picked a draw');
    expect(email.text).toContain('- Leeds v Brentford: You picked Brentford');
    expect(email.text).toContain(
      "- Bournemouth v Fulham: Postponed: not part of this round's picks",
    );
    expect(email.html.indexOf('Chelsea')).toBeLessThan(email.html.indexOf('Everton'));
    expect(email.html).toContain('✓ Chelsea');
    expect(email.html).toContain('✓ Draw');
  });

  it('names no side while picks are sealed', async () => {
    const email = await pickReceiptEmail(receipt(['sealed', 'sealed', null]));

    expect(email.subject).toBe('Matchweek 15: 2 of 3 picks sealed');
    expect(email.text).toContain('2 of 3 picks sealed for Matchweek 15 in Friday Five-a-side.');
    expect(email.text).toContain('- Chelsea v Everton: Picked, sealed until kickoff');
    expect(email.html).toContain('only the device you picked on can show them');
    expect(email.text).toContain('We’ll email you the full list when they open.');
    expect(email.text).toContain('- Leeds v Brentford: No pick');
    for (const part of [email.text, email.html]) {
      expect(part).not.toContain('You picked');
      expect(part).not.toContain('✓');
    }
  });

  it('links to My picks and to the setting that turns receipts off', async () => {
    const { text, html } = await pickReceiptEmail(receipt(['home']));
    expect(text).toContain('https://kickoff.test/picks');
    expect(text).toContain('https://kickoff.test/profile');
    expect(html).toContain('href="https://kickoff.test/picks"');
    expect(html).toContain('href="https://kickoff.test/profile"');
  });

  it('switches to dark colours where the email app supports it', async () => {
    const { html } = await pickReceiptEmail(receipt(['home']));
    expect(html).toContain('<meta name="color-scheme" content="light dark"');
    expect(html).toContain('@media (prefers-color-scheme: dark)');
  });

  it('escapes names in the HTML', async () => {
    const input = receipt(['home']);
    const { html } = await pickReceiptEmail({ ...input, poolName: '<script>x</script>' });
    expect(html).not.toContain('<script>x');
  });

  it('matches the approved layout, sealed and open', async () => {
    const sealed = await pickReceiptEmail(receipt(['sealed', 'sealed', null]));
    await expect(sealed.html).toMatchFileSnapshot('__snapshots__/pick-receipt-sealed.html');
    const open = await pickReceiptEmail(receipt(['home', 'draw', 'away']));
    await expect(open.html).toMatchFileSnapshot('__snapshots__/pick-receipt-open.html');
  });
});

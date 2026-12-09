// A composition story: a preview of the pick receipt email from @kickoff/email (see ./README.md).
import { pickReceiptEmail } from '@kickoff/email/templates';
import { expect } from 'storybook/test';

import styles from './compositions.module.css';

import type { PickReceiptInput, ReceiptPick } from '@kickoff/email/templates';
import type { Meta, StoryObj } from '@storybook/react-vite';

const receipt = (picks: readonly ReceiptPick[]): PickReceiptInput => ({
  to: 'player@example.com',
  poolName: 'Friday Five-a-side',
  roundTitle: 'Matchweek 15',
  deadline: 'Sat 13 Dec · 12:30',
  picksUrl: 'https://kickoff.example/picks',
  settingsUrl: 'https://kickoff.example/profile',
  groups: [
    {
      label: 'Sat 13 Dec · 12:30',
      matches: [
        { home: 'Chelsea', away: 'Everton', pick: picks[0] ?? null },
        { home: 'Arsenal', away: 'Sunderland', pick: picks[1] ?? null },
        { home: 'Bournemouth', away: 'Fulham', pick: null, note: 'Postponed' },
      ],
    },
    {
      label: 'Sun 14 Dec · 14:00',
      matches: [
        { home: 'Liverpool', away: 'Man Utd', pick: picks[2] ?? null },
        { home: 'Crystal Palace', away: 'Nottm Forest', pick: picks[3] ?? null },
      ],
    },
  ],
});

interface Args {
  picks: readonly ReceiptPick[];
}

/** Emails are whole HTML documents, so the preview shows the rendered email in a frame. */
const meta = {
  title: 'Compositions/Pick receipt email',
  parameters: { layout: 'padded' },
  loaders: [async ({ args }) => ({ email: await pickReceiptEmail(receipt(args.picks)) })],
  render: (_args, { loaded }) => {
    const { email } = loaded as { email: Awaited<ReturnType<typeof pickReceiptEmail>> };
    return (
      <div className={styles.emailPreview}>
        <p className={styles.emailSubject}>{email.subject}</p>
        <iframe
          className={styles.emailFrame}
          title={email.subject}
          srcDoc={email.html}
          // Emails run no scripts; an empty sandbox keeps the preview to plain HTML too.
          sandbox=""
        />
      </div>
    );
  },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

/** After kickoff: the picks are open, so the email names each pick. */
export const Picks: Story = {
  args: { picks: ['home', 'away', 'draw', 'away'] },
};

/** Before kickoff: the picks are sealed, so the email says which matches were picked, not how. */
export const Sealed: Story = {
  args: { picks: ['sealed', 'sealed', null, 'sealed'] },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe');
    await expect(frame?.srcdoc).toContain('Picked. Sealed until kickoff.');
    await expect(frame?.srcdoc).not.toContain('✓');
  },
};

/** Long names wrap inside their half of the row; the "v" stays in the middle. */
export const LongNames: Story = {
  args: { picks: ['home', 'away', 'home', 'away'] },
  loaders: [
    async () => {
      const input = receipt(['home', 'away', 'home', 'away']);
      return {
        email: await pickReceiptEmail({
          ...input,
          poolName: 'The Thursday Night Five-a-side Legends',
          groups: [
            {
              label: 'Sat 13 Dec · 12:30',
              matches: [
                { home: 'Wolverhampton Wanderers', away: 'Brighton & Hove Albion', pick: 'home' },
                { home: 'Sheffield Wednesday', away: 'West Bromwich Albion', pick: 'away' },
              ],
            },
          ],
        }),
      };
    },
  ],
};

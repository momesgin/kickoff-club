// A composition story: a preview of the "picks are open" email from @kickoff/email (see ./README.md).
import { picksOpenEmail } from '@kickoff/email/templates';
import { expect } from 'storybook/test';

import styles from './compositions.module.css';

import type { PicksOpenInput } from '@kickoff/email/templates';
import type { Meta, StoryObj } from '@storybook/react-vite';

const email = (receipt: boolean, revealAlert: boolean): PicksOpenInput => ({
  to: 'player@example.com',
  poolName: 'Friday Five-a-side',
  roundTitle: 'Matchweek 15',
  revealAlert,
  resultsUrl: 'https://kickoff.example/results/15',
  settingsUrl: 'https://kickoff.example/profile',
  ...(receipt && {
    groups: [
      {
        label: 'Sat 13 Dec · 12:30',
        matches: [
          { home: 'Chelsea', away: 'Everton', pick: 'home' as const },
          { home: 'Arsenal', away: 'Sunderland', pick: 'away' as const },
          { home: 'Bournemouth', away: 'Fulham', pick: null, note: 'Postponed' },
        ],
      },
      {
        label: 'Sun 14 Dec · 14:00',
        matches: [
          { home: 'Liverpool', away: 'Man Utd', pick: 'draw' as const },
          { home: 'Crystal Palace', away: 'Nottm Forest', pick: null },
        ],
      },
    ],
  }),
});

interface Args {
  receipt: boolean;
  revealAlert: boolean;
}

/** Emails are whole HTML documents, so the preview shows the rendered email in a frame. */
const meta = {
  title: 'Compositions/Picks open email',
  parameters: { layout: 'padded' },
  loaders: [
    async ({ args }) => ({ email: await picksOpenEmail(email(args.receipt, args.revealAlert)) }),
  ],
  render: (_args, { loaded }) => {
    const { email: message } = loaded as { email: Awaited<ReturnType<typeof picksOpenEmail>> };
    return (
      <div className={styles.emailPreview}>
        <p className={styles.emailSubject}>{message.subject}</p>
        <iframe
          className={styles.emailFrame}
          title={message.subject}
          srcDoc={message.html}
          // Emails run no scripts; an empty sandbox keeps the preview to plain HTML too.
          sandbox=""
        />
      </div>
    );
  },
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Receipts and reveal alerts on: your picks, and a link to everyone's. */
export const PicksAndAlert: Story = {
  args: { receipt: true, revealAlert: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Matchweek 15 picks are open')).toBeVisible();
  },
};

/** Reveal alerts only: a short note with the link. */
export const AlertOnly: Story = { args: { receipt: false, revealAlert: true } };

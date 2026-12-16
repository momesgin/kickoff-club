// A composition story: a preview of the new-season email from @kickoff/email (see ./README.md).
import { newSeasonEmail } from '@kickoff/email/templates';
import { expect } from 'storybook/test';

import styles from './compositions.module.css';

import type { Meta, StoryObj } from '@storybook/react-vite';

interface Args {
  adminName: string;
  poolName: string;
}

/** Emails are whole HTML documents, so the preview shows the rendered email in a frame. */
const meta = {
  title: 'Compositions/New season email',
  parameters: { layout: 'padded' },
  loaders: [
    async ({ args }) => ({
      email: await newSeasonEmail({
        to: 'player@example.com',
        ...args,
        seasonName: '2027/28',
        poolUrl: 'https://kickoff.example/leagues/p2',
        leaveUrl: 'https://kickoff.example/leagues/p2/leave',
      }),
    }),
  ],
  render: (_args, { loaded }) => {
    const { email } = loaded as { email: Awaited<ReturnType<typeof newSeasonEmail>> };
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

/** What each player carried over gets when the admin starts the next season. */
export const Default: Story = {
  args: { adminName: 'Mo', poolName: 'Office League' },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe');
    await expect(frame?.srcdoc).toContain('href="https://kickoff.example/leagues/p2/leave"');
  },
};

/** A long pool name. */
export const LongName: Story = {
  args: { adminName: 'Mo', poolName: 'The Thursday Night Five-a-side Legends' },
};

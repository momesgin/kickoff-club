// A composition story: a preview of the email invite from @kickoff/email (see ./README.md).
import { poolInviteEmail } from '@kickoff/email/templates';
import { expect } from 'storybook/test';

import styles from './compositions.module.css';

import type { PoolInviteInput } from '@kickoff/email/templates';
import type { Meta, StoryObj } from '@storybook/react-vite';

interface Args {
  inviterName: string;
  poolName: string;
}

const invite = ({ inviterName, poolName }: Args): PoolInviteInput => ({
  to: 'friend@example.com',
  inviterName,
  poolName,
  competition: 'Premier League 2026/27',
  roundWord: 'matchweek',
  joinUrl: 'https://kickoff.example/join/abc',
});

/** Emails are whole HTML documents, so the preview shows the rendered email in a frame. */
const meta = {
  title: 'Compositions/Pool invite email',
  parameters: { layout: 'padded' },
  loaders: [async ({ args }) => ({ email: await poolInviteEmail(invite(args)) })],
  render: (_args, { loaded }) => {
    const { email } = loaded as { email: Awaited<ReturnType<typeof poolInviteEmail>> };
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

/** The usual invite. */
export const Default: Story = {
  args: { inviterName: 'Dan P', poolName: 'Friday Five-a-side' },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe');
    await expect(frame?.srcdoc).toContain('Join Friday Five-a-side');
  },
};

/** A long pool name and inviter name. */
export const LongNames: Story = {
  args: {
    inviterName: 'Maximiliana Featherstonehaugh',
    poolName: 'The Thursday Night Five-a-side Legends',
  },
};

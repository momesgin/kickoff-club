// A composition story: a preview of the pool-deleted recap from @kickoff/email (see ./README.md).
import { poolDeletedEmail } from '@kickoff/email/templates';
import { expect } from 'storybook/test';

import styles from './compositions.module.css';

import type { PoolDeletedInput } from '@kickoff/email/templates';
import type { Meta, StoryObj } from '@storybook/react-vite';

interface Args {
  poolName: string;
  deletedBy: string | null;
  revealed: boolean;
}

const recap = ({ poolName, deletedBy, revealed }: Args): PoolDeletedInput => ({
  to: 'player@example.com',
  poolName,
  deletedBy,
  roundWord: 'matchweek',
  standing: revealed
    ? {
        place: '3rd',
        shared: false,
        tableSize: 12,
        points: 41,
        correct: 63,
        exact: null,
        picks: 150,
        rounds: 15,
      }
    : null,
  leaders: revealed ? { names: ['Sara'], points: 52 } : null,
  poolsUrl: 'https://kickoff.example/leagues',
});

/** Emails are whole HTML documents, so the preview shows the rendered email in a frame. */
const meta = {
  title: 'Compositions/Pool deleted email',
  parameters: { layout: 'padded' },
  loaders: [async ({ args }) => ({ email: await poolDeletedEmail(recap(args)) })],
  render: (_args, { loaded }) => {
    const { email } = loaded as { email: Awaited<ReturnType<typeof poolDeletedEmail>> };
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

/** What a player gets after the admin deletes the pool mid-season. */
export const Default: Story = {
  args: { poolName: 'Office League', deletedBy: 'Mo', revealed: true },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe');
    await expect(frame?.srcdoc).toContain('You finished 3rd of 12 with 41 points.');
  },
};

/** The admin's own copy. */
export const ToTheAdmin: Story = {
  args: { poolName: 'Office League', deletedBy: null, revealed: true },
};

/** Deleted before the first reveal: nothing to recap. */
export const BeforeTheFirstReveal: Story = {
  args: { poolName: 'Office League', deletedBy: 'Mo', revealed: false },
};

/** A long pool name and admin name. */
export const LongNames: Story = {
  args: {
    poolName: 'The Thursday Night Five-a-side Legends',
    deletedBy: 'Maximiliana Featherstonehaugh',
    revealed: true,
  },
};

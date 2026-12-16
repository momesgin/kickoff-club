// A composition story: a preview of the deadline reminder email from @kickoff/email (see ./README.md).
import { deadlineReminderEmail } from '@kickoff/email/templates';
import { expect } from 'storybook/test';

import styles from './compositions.module.css';

import type { DeadlineReminderInput } from '@kickoff/email/templates';
import type { Meta, StoryObj } from '@storybook/react-vite';

interface Args {
  missing: number;
  total: number;
  timeLeft: string;
  leagueNames: string[];
}

const reminder = ({ missing, total, timeLeft, leagueNames }: Args): DeadlineReminderInput => ({
  to: 'player@example.com',
  leagueNames,
  roundTitle: 'Matchweek 15',
  deadline: 'Sat 13 Dec · 12:30',
  timeLeft,
  missing,
  total,
  picksUrl: 'https://kickoff.example/picks',
  settingsUrl: 'https://kickoff.example/profile',
});

/** Emails are whole HTML documents, so the preview shows the rendered email in a frame. */
const meta = {
  title: 'Compositions/Deadline reminder email',
  parameters: { layout: 'padded' },
  loaders: [async ({ args }) => ({ email: await deadlineReminderEmail(reminder(args)) })],
  render: (_args, { loaded }) => {
    const { email } = loaded as { email: Awaited<ReturnType<typeof deadlineReminderEmail>> };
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

/** Two hours out, with some picks made: says how many are left. */
export const SomeMissing: Story = {
  args: { missing: 4, total: 10, timeLeft: '2 hours', leagueNames: ['Friday Five-a-side'] },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe');
    await expect(frame?.srcdoc).toContain('4 of 10 matches');
  },
};

/** A day out, nothing picked yet. */
export const NothingPicked: Story = {
  args: { missing: 10, total: 10, timeLeft: '1 day', leagueNames: ['Friday Five-a-side'] },
};

/** A player in three leagues gets one reminder that names them all (#448). */
export const SeveralLeagues: Story = {
  args: {
    missing: 4,
    total: 10,
    timeLeft: '2 hours',
    leagueNames: ['EPL', 'Friday Five-a-side', 'Work league'],
  },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe');
    await expect(frame?.srcdoc).toContain(
      'Each pick counts in all your leagues: EPL, Friday Five-a-side and Work league.',
    );
  },
};

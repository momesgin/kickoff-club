// A composition story: a preview of the season-over recap from @kickoff/email (see ./README.md).
import { seasonOverEmail } from '@kickoff/email/templates';
import { expect } from 'storybook/test';

import styles from './compositions.module.css';

import type { SeasonOverInput } from '@kickoff/email/templates';
import type { Meta, StoryObj } from '@storybook/react-vite';

interface Args {
  poolName: string;
  place: 'first' | 'jointFirst' | 'third' | 'none';
}

const standing = (place: Args['place']): SeasonOverInput['standing'] => {
  if (place === 'none') return null;
  return {
    place: place === 'third' ? '3rd' : '1st',
    shared: place === 'jointFirst',
    tableSize: 12,
    points: place === 'third' ? 71 : 84,
    correct: place === 'third' ? 142 : 168,
    exact: place === 'third' ? 31 : 40,
    picks: 380,
    rounds: 38,
  };
};

const recap = ({ poolName, place }: Args): SeasonOverInput => ({
  to: 'player@example.com',
  poolName,
  seasonName: '2026/27',
  roundWord: 'matchweek',
  standing: standing(place),
  leaders: place === 'third' ? { names: ['Sara'], points: 84 } : null,
  tableUrl: 'https://kickoff.example/leagues/p1/table',
  settingsUrl: 'https://kickoff.example/profile',
});

/** Emails are whole HTML documents, so the preview shows the rendered email in a frame. */
const meta = {
  title: 'Compositions/Season over email',
  parameters: { layout: 'padded' },
  loaders: [async ({ args }) => ({ email: await seasonOverEmail(recap(args)) })],
  render: (_args, { loaded }) => {
    const { email } = loaded as { email: Awaited<ReturnType<typeof seasonOverEmail>> };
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

/** What most players get when the last matchweek is revealed. */
export const Default: Story = {
  args: { poolName: 'Office League', place: 'third' },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector('iframe');
    await expect(frame?.srcdoc).toContain('You finished 3rd of 12 with 71 points.');
  },
};

/** The winner's copy: no separate "finished first" line. */
export const ToTheWinner: Story = {
  args: { poolName: 'Office League', place: 'first' },
};

/** Two players level on points at the top. */
export const SharedFirst: Story = {
  args: { poolName: 'Office League', place: 'jointFirst' },
};

/** A long pool name. */
export const LongName: Story = {
  args: { poolName: 'The Thursday Night Five-a-side Legends', place: 'third' },
};

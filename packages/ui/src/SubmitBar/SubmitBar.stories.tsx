import { expect } from 'storybook/test';

import { SubmitBar } from './SubmitBar.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/SubmitBar',
  component: SubmitBar,
  args: {
    title: 'Matchweek 15',
    detail: 'Saved · Locks in 1d 16h',
    picked: 6,
    saved: 6,
    total: 10,
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 'var(--size-input)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SubmitBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = { args: { picked: 0, saved: 0, detail: 'Locks in 1d 16h' } };

/** Some picks made and saved: the count, and no button. */
export const Partial: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('6 of 10 picked');
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

/** A save is on its way. */
export const Saving: Story = { args: { picked: 7, detail: 'Saving…' } };

/** The server holds a pick for every match. */
export const AllSaved: Story = {
  args: { picked: 10, saved: 10, allSaved: true, detail: 'Locks in 1d 16h' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('All 10 saved');
  },
};

/** One save failed and is being tried again. */
export const NotSavedYet: Story = {
  args: { picked: 10, saved: 9, tone: 'warning', detail: '1 pick not saved yet' },
};

/** Saving keeps failing. */
export const SaveFailed: Story = {
  args: { picked: 10, saved: 8, tone: 'danger', detail: '2 picks not saved' },
};

/** After the first kickoff: the count stays as it was. */
/** A player in a home/away league and a score league: a count for each (#468). */
export const TwoCounts: Story = {
  args: {
    picked: 4,
    detail: 'Locks in 2d 6h',
    counts: [
      { label: 'Local League', picked: 4 },
      { label: 'EPL scores', picked: 2 },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Local League 4 of 10EPL scores 2 of 10',
    );
  },
};

export const DeadlinePassed: Story = {
  args: { picked: 9, saved: 9, locked: true, detail: 'Locked at 15:00 Sat' },
};

/** A long title and line truncate; the count never does. */
export const Stress: Story = {
  args: {
    title: 'Matchweek 15 · The Sunday League of Extraordinary Gentlemen',
    detail: 'Saved · Locks in 1d 16h, at the first kickoff on Saturday',
    picked: 10,
    saved: 10,
    allSaved: true,
  },
  globals: { viewport: { value: 'narrow' } },
};

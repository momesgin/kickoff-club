import { expect } from 'storybook/test';

import { SubmitBar } from './SubmitBar.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/SubmitBar',
  component: SubmitBar,
  args: {
    title: 'Matchweek 15',
    detail: 'Saved',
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

export const Empty: Story = { args: { picked: 0, saved: 0, detail: 'No picks saved yet' } };

/** Some picks made and saved: the count, the bar, and no button. */
export const Partial: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('6 of 10 saved');
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

/** A save is on its way: its part of the bar is faint. */
export const Saving: Story = { args: { picked: 7, detail: 'Saving…' } };

/** The server holds a pick for every match. */
export const AllSaved: Story = {
  args: { picked: 10, saved: 10, allSaved: true, detail: 'Saved' },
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

/** After the deadline: only picks saved in time count. */
export const DeadlinePassed: Story = {
  args: { picked: 9, saved: 9, locked: true, detail: 'Locked at the deadline' },
};

/** A long title and line truncate; the count never does. */
export const Stress: Story = {
  args: {
    title: 'Matchweek 15 · The Sunday League of Extraordinary Gentlemen',
    detail: 'Saved on this device and on the server, ready for the first kickoff on Saturday',
    picked: 10,
    saved: 10,
    allSaved: true,
  },
  globals: { viewport: { value: 'narrow' } },
};

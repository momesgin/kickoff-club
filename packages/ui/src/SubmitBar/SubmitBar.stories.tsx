import { expect, fn, userEvent } from 'storybook/test';

import { SubmitBar } from './SubmitBar.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/SubmitBar',
  component: SubmitBar,
  args: {
    title: 'Matchweek 15',
    deadline: 'Locks in 1d 16h',
    picked: 6,
    total: 10,
    onSubmit: fn(),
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

export const Empty: Story = { args: { picked: 0 } };

export const Partial: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('6 of 10 picked');
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

export const Complete: Story = {
  args: { picked: 10 },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Submit picks' }));
    await expect(args.onSubmit).toHaveBeenCalledOnce();
  },
};

export const Submitting: Story = { args: { picked: 10, submitting: true } };

/** Picks already saved and nothing changed since: Update picks shows but is off. */
export const NothingToUpdate: Story = {
  args: { picked: 10, submitLabel: 'Update picks', submitDisabled: true },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole('button', { name: 'Update picks' });
    await expect(button).toBeDisabled();
    await userEvent.click(button);
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

/** After the first kickoff: the count stays and nothing can be submitted. */
export const DeadlinePassed: Story = {
  args: { picked: 9, locked: true, deadline: 'Locked at 15:00 Sat' },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

/** A long pool title truncates; the count never does. */
export const Stress: Story = {
  args: {
    title: 'Matchweek 15 · The Sunday League of Extraordinary Gentlemen',
    deadline: 'Locks in 1d 16h, at the first kickoff on Saturday',
    picked: 10,
    submitLabel: 'Submit all picks now',
  },
  globals: { viewport: { value: 'narrow' } },
};

import { expect, fn, userEvent } from 'storybook/test';

import { Notice } from './Notice.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Feedback/Notice',
  component: Notice,
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof Notice>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Offline submit: the error is announced at once. */
export const Danger: Story = {
  args: {
    kind: 'danger',
    live: true,
    children:
      'Your picks could not be sent. They are saved on this phone and will retry when you are back online.',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent(/could not be sent/);
  },
};

export const Warning: Story = {
  args: {
    kind: 'warning',
    children:
      'Brighton v Fulham was postponed. Your pick stays locked and counts when it is played.',
  },
};

export const Info: Story = {
  args: {
    children:
      'Your picks are encrypted on this phone and time-locked to kickoff. Nobody can read them before then, not even the admin.',
  },
};

export const Dismissible: Story = {
  args: { ...Info.args, onDismiss: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Dismiss' }));
    await expect(args.onDismiss).toHaveBeenCalledOnce();
  },
};

export const Stress: Story = {
  args: {
    kind: 'danger',
    onDismiss: fn(),
    children:
      'Your picks for Matchweek 15 could not be sent because the connection dropped halfway. They are saved on this phone, sealed, and will be sent automatically when you are back online, before the deadline at 12:30 on Saturday.',
  },
  globals: { viewport: { value: 'narrow' } },
};

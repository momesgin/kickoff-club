import { expect } from 'storybook/test';

import { Button } from '../Button/Button.tsx';
import { EmptyState } from './EmptyState.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Feedback/EmptyState',
  component: EmptyState,
  args: {
    heading: 'No leagues yet',
    body: 'Create a league for your group, or ask a friend for an invite link.',
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'No leagues yet' })).toBeVisible();
  },
};

export const WithAction: Story = {
  args: { action: <Button href="#create">Create a league</Button> },
};

/** Loading failed: same card, says what happened and offers a retry. */
export const LoadFailed: Story = {
  args: {
    icon: 'close',
    heading: 'Couldn’t load the table',
    body: 'Something went wrong on our side. Your picks are safe.',
    action: <Button kind="secondary">Try again</Button>,
  },
};

/** No connection and nothing saved on the phone yet. */
export const Offline: Story = {
  args: {
    icon: 'clock',
    heading: 'You’re offline',
    body: 'Results and the table will load when you’re back online.',
  },
};

export const Stress: Story = {
  args: {
    heading: 'No matches this matchweek because of the international break',
    body: 'The Premier League takes a break for international fixtures. Picks open again on Monday 17 November for Matchweek 12, which starts on Saturday 22 November.',
    action: <Button href="#">See the fixtures</Button>,
  },
  globals: { viewport: { value: 'narrow' } },
};

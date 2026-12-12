import { expect } from 'storybook/test';

import { PoolCard } from './PoolCard.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Cards/PoolCard',
  component: PoolCard,
  args: {
    name: 'Sunday Picks',
    meta: 'Premier League 2026/27 · 12 players',
    admin: true,
    stats: [
      { value: '1st', label: 'Your rank' },
      { value: '87', label: 'Points' },
      { value: '6 of 10', label: 'MW15 picked' },
    ],
    action: { label: 'Finish your picks · 1d 16h left', href: '#picks' },
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof PoolCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Admin: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { name: 'Sunday Picks' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Finish your picks/ })).toHaveAttribute(
      'href',
      '#picks',
    );
  },
};

export const Player: Story = { args: { admin: false } };

/** A Premier League pool with the default logo: the trophy on dark purple. */
export const WithPoolLogo: Story = { args: { logo: { fallback: 'premier-league' } } };

/** All picked: nothing to do, so no button. */
export const AllPicked: Story = {
  args: {
    admin: false,
    stats: [
      { value: '3rd', label: 'Your rank' },
      { value: '64', label: 'Points' },
      { value: '10 of 10', label: 'MW15 picked' },
    ],
    action: undefined,
  },
};

/** A pool that hasn't started: no stats yet. */
export const NotStarted: Story = {
  args: { stats: undefined, action: { label: 'Invite players', href: '#invite' } },
};

export const Stress: Story = {
  args: {
    name: 'The Thursday Night Five-a-Side Prophets',
    meta: 'Premier League 2026/27 · 30 players · entry £10',
    stats: [
      { value: '=12th', label: 'Your rank' },
      { value: '1,240', label: 'Points' },
      { value: '10 of 10', label: 'MW38 picked' },
    ],
  },
  globals: { viewport: { value: 'narrow' } },
};

import { expect } from 'storybook/test';

import { CheckBadge } from './CheckBadge.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Atoms/CheckBadge',
  component: CheckBadge,
} satisfies Meta<typeof CheckBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** On its own it needs a label; next to "You picked Arsenal" it doesn't. */
export const WithLabel: Story = {
  args: { label: 'Your pick' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Your pick' })).toBeVisible();
  },
};

/** In use: next to the team name on a picked team box. */
export const OnPickedTeam: Story = {
  render: () => (
    <span
      style={{
        display: 'inline-flex',
        gap: 'var(--space-8)',
        alignItems: 'center',
        padding: 'var(--space-12) var(--space-16)',
        borderRadius: 'var(--radius-md)',
        background: 'var(--color-accent-picked)',
        color: 'var(--color-text-on-picked)',
        font: 'var(--text-body-strong)',
      }}
    >
      Arsenal
      <CheckBadge />
    </span>
  ),
};

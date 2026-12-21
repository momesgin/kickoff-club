import { expect } from 'storybook/test';

import { Badge } from './Badge.tsx';

import type { BadgeKind } from './Badge.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const kinds: BadgeKind[] = ['strong', 'brand', 'neutral', 'danger', 'warning', 'success'];

const meta = {
  title: 'Atoms/Badge',
  component: Badge,
  args: { kind: 'neutral', children: 'FT' },
  argTypes: { kind: { control: 'inline-radio', options: kinds } },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

/** "FT" on a finished match card. */
export const FullTime: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('FT')).toBeVisible();
  },
};

export const AllKinds: Story = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-8)' }}>
      <Badge kind="strong">Admin</Badge>
      <Badge kind="brand">+3 exact</Badge>
      <Badge kind="neutral">Imported</Badge>
      <Badge kind="danger">Missed</Badge>
      <Badge kind="warning">Postponed</Badge>
      <Badge kind="success">Read</Badge>
    </div>
  ),
};

/** A label too long for its space is cut with an ellipsis instead of breaking the row. */
export const Stress: Story = {
  args: { kind: 'warning', children: 'Postponed until further notice by the league' },
  decorators: [
    (Story) => (
      <div style={{ width: 'calc(var(--space-64) * 2)' }}>
        <Story />
      </div>
    ),
  ],
  globals: { viewport: { value: 'narrow' } },
  play: async ({ canvas }) => {
    const badge = canvas.getByText(/Postponed/);
    await expect(badge.scrollWidth).toBeGreaterThan(badge.clientWidth);
    await expect(getComputedStyle(badge).textOverflow).toBe('ellipsis');
  },
};

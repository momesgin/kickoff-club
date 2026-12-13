import { expect } from 'storybook/test';

import { StatCard } from './StatCard.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Cards/StatCard',
  component: StatCard,
  args: { value: '1st', label: 'Your rank' },
} satisfies Meta<typeof StatCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Rank: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('term')).toHaveTextContent('Your rank');
    await expect(canvas.getByRole('definition')).toHaveTextContent('1st');
  },
};

/** Three side by side, as on the profile page. */
export const Row: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
      <StatCard value="1st" label="Your rank" />
      <StatCard value="87" label="Points" />
      <StatCard value="72%" label="Right picks" />
    </div>
  ),
  globals: { viewport: { value: 'phone' } },
};

export const Stress: Story = {
  args: { value: '1,240', label: 'Points across every season you have played' },
  globals: { viewport: { value: 'narrow' } },
  render: (args) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
      <StatCard {...args} />
      <StatCard value="=12th" label="Your rank" />
      <StatCard value="10 of 10" label="Picked" />
    </div>
  ),
};

/** Two players share the lead: the names wrap onto a second line instead of being cut (#309). */
export const SharedLead: Story = {
  args: { value: 'You and Emma Thompson', label: 'Leading · 0 of 7' },
  globals: { viewport: { value: 'phone' } },
  render: (args) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
      <StatCard {...args} />
      <StatCard value="0 of 7" label="Your correct picks" />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('You and Emma Thompson')).toBeVisible();
  },
};

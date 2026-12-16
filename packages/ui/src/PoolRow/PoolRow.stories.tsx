import { expect, fn, userEvent } from 'storybook/test';

import { PoolRow } from './PoolRow.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Lists/PoolRow',
  component: PoolRow,
  args: { name: 'Work league', meta: 'Premier League · 3rd of 8 · all 10 picked', href: '#work' },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof PoolRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Player: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: /^Work league/ })).toHaveAttribute(
      'href',
      '#work',
    );
  },
};

export const Admin: Story = {
  args: { name: 'Sunday Picks', meta: 'Premier League · 1st of 12 · 6 of 10 picked', admin: true },
};

/** A Premier League pool with the default logo in place of the letter. */
export const WithPoolLogo: Story = {
  args: {
    name: 'Sunday Picks',
    meta: 'Premier League · 1st of 12',
    logo: { fallback: 'premier-league' },
  },
};

/** On Your pools each row has a menu with Open pool and Leave pool (#438). */
export const WithOptions: Story = {
  args: { onOptions: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Options for Work league' }));
    await expect(args.onOptions).toHaveBeenCalledOnce();
  },
};

export const Stress: Story = {
  args: {
    name: 'The Thursday Night Five-a-Side Prophets',
    meta: 'Premier League · =12th of 30 · 6 of 10 picked · deadline in 2 hours',
    admin: true,
  },
  globals: { viewport: { value: 'narrow' } },
  render: (args) => (
    <div style={{ display: 'grid', gap: '0.5rem' }}>
      <PoolRow {...args} />
      <PoolRow {...args} onOptions={fn()} />
      <PoolRow name="دوری یکشنبه‌ها" meta="Premier League · 2nd of 6" href="#" />
      <PoolRow name="Échecs FC" meta="Premier League · 4th of 9" href="#" />
    </div>
  ),
};

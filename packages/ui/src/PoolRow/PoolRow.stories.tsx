import { expect, fn, userEvent } from 'storybook/test';

import { Button } from '../Button/Button.tsx';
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
export const PrivateAndPublic: Story = {
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-8)' }}>
      <PoolRow {...args} name="Brothers" meta="2nd of 10 · 94 pts" access="private" admin />
      <PoolRow {...args} name="Office Picks" meta="5th of 23 · 30 pts" access="public" />
    </div>
  ),
};

/** A public league from search, with Join in place of the chevron (#530). */
export const WithAction: Story = {
  args: {
    name: 'Sunday League',
    meta: 'Premier League · 18 players',
    href: undefined,
    access: 'public',
    action: (
      <Button kind="primary" type="button">
        Join
      </Button>
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('link')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Join' })).toBeVisible();
  },
};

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
    access: 'private',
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

/**
 * In a narrow grid list, as on Leagues, a long name ends in "…" and the card stays inside the
 * list. Before, the name's one line made the card wider than the screen.
 */
export const LongNameInNarrowList: Story = {
  args: {
    name: 'Everyone’s EPL · Second Half Season Special',
    admin: true,
    access: 'public',
    onOptions: fn(),
  },
  render: ({ onOptions, ...plain }) => (
    <ul
      data-testid="list"
      style={{ display: 'grid', gap: '0.75rem', inlineSize: '18rem', margin: 0, padding: 0 }}
    >
      <li style={{ listStyle: 'none' }}>
        <PoolRow {...plain} onOptions={onOptions} />
      </li>
      <li style={{ listStyle: 'none' }}>
        <PoolRow {...plain} />
      </li>
    </ul>
  ),
  play: async ({ canvas }) => {
    const list = canvas.getByTestId('list').getBoundingClientRect();
    for (const item of canvas.getAllByRole('listitem')) {
      await expect(item.getBoundingClientRect().right).toBeLessThanOrEqual(list.right);
    }
  },
};

/** More under the name across the card, like the place and points in the wide league grid (#556). */
export const WithFooter: Story = {
  args: {
    name: 'Brothers',
    meta: '10 players',
    access: 'private',
    admin: true,
    onOptions: fn(),
    footer: <span>Your place 1st · 94 points · All 10 picks in</span>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Your place 1st/)).toBeVisible();
    await expect(canvas.getByRole('link', { name: /^Brothers/ })).toBeVisible();
  },
};

import { expect } from 'storybook/test';

import { Pager } from './Pager.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Nav/Pager',
  component: Pager,
  args: {
    label: '51–100 of 1,240 players',
    previous: '?page=1',
    next: '?page=3',
    'aria-label': 'Table pages',
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof Pager>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Middle: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('navigation', { name: 'Table pages' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Previous' })).toHaveAttribute('href', '?page=1');
    await expect(canvas.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '?page=3');
  },
};

/** The first page: Previous keeps its space, hidden, so Next doesn't move. */
export const First: Story = {
  args: { label: '1–50 of 1,240 players', previous: undefined, next: '?page=2' },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('link', { name: 'Previous' })).toBeNull();
  },
};

export const Last: Story = {
  args: { label: '1,201–1,240 of 1,240 players', next: undefined, previous: '?page=24' },
};

export const Stress: Story = {
  args: { label: '100,001–100,050 of 1,000,000 players in the league' },
  globals: { viewport: { value: 'narrow' } },
};

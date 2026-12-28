import { expect } from 'storybook/test';

import { HeadToHead } from './HeadToHead.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Table/HeadToHead',
  component: HeadToHead,
  args: {
    yourName: 'Mo',
    theirName: 'Ali',
    won: { you: 9, them: 6 },
    wonLabel: 'matchweeks won',
    drawn: 2,
    stats: [
      { label: 'Points', you: 118, them: 109 },
      { label: 'Right picks', you: 72, them: 69 },
      { label: 'Exact scores', you: 23, them: 20 },
    ],
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof HeadToHead>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ScoreLeague: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('9 – 6')).toBeVisible();
  },
};

/** A home or away league has no exact scores. */
export const HomeAwayLeague: Story = {
  args: {
    stats: [
      { label: 'Points', you: 94, them: 93 },
      { label: 'Right picks', you: 94, them: 93 },
    ],
  },
};

/** One player has everything, or nobody has anything yet. */
export const OneSided: Story = {
  args: {
    won: { you: 0, them: 1 },
    drawn: 0,
    stats: [
      { label: 'Points', you: 0, them: 12 },
      { label: 'Exact scores', you: 0, them: 0 },
    ],
  },
};

export const Stress: Story = {
  args: {
    yourName: 'Alexandria Montgomery-Fitzgerald',
    theirName: 'Christopher Montgomery-Fitzgerald',
    won: { you: 18, them: 17 },
    drawn: 3,
  },
  globals: { viewport: { value: 'narrow' } },
};

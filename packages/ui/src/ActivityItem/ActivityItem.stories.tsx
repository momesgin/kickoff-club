import { expect } from 'storybook/test';

import { ActivityItem } from './ActivityItem.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Lists/ActivityItem',
  component: ActivityItem,
  args: {
    sentence: 'Kaveh moved the Matchweek 16 deadline to Fri 19 Dec, 19:30',
    time: 'Today, 09:12',
    dateTime: '2026-12-09T09:12:00Z',
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof ActivityItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Deadline: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Today, 09:12')).toHaveAttribute(
      'datetime',
      '2026-12-09T09:12:00Z',
    );
  },
};

export const Log: Story = {
  render: () => (
    <div>
      <ActivityItem
        icon="check"
        sentence="Mo corrected Brentford v Newcastle to 2–1 (data feed said 1–1). Reason: feed missed a late goal."
        time="Yesterday, 22:40"
        dateTime="2026-12-08T22:40:00Z"
      />
      <ActivityItem
        icon="plus"
        sentence="Sara joined the league"
        time="Mon 8 Dec, 18:05"
        dateTime="2026-12-08T18:05:00Z"
      />
      <ActivityItem
        icon="manage"
        sentence="Mo made Kaveh a co-admin"
        time="Sun 7 Dec, 11:30"
        dateTime="2026-12-07T11:30:00Z"
      />
    </div>
  ),
};

export const Stress: Story = {
  args: {
    sentence:
      'Kaveh voided Brighton v Fulham (postponed twice, no new date). Nobody gets a point for it, and the table was worked out again for all 30 players.',
  },
  globals: { viewport: { value: 'narrow' } },
};

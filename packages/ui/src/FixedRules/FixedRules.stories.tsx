import { FixedRules } from './FixedRules.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Lists/FixedRules',
  component: FixedRules,
} satisfies Meta<typeof FixedRules>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Under the editable settings on Create a pool. */
export const CreatePool: Story = {
  args: {
    note: 'Same for every league',
    rules: [
      {
        label: 'Deadline',
        value: 'All picks for a Matchweek lock when its first match kicks off.',
      },
      { label: 'Missed pick', value: 'No pick before the deadline scores 0 points.' },
      {
        label: 'Postponed match',
        value: 'Counts when it’s played. Picks made before the original deadline stay locked.',
      },
    ],
  },
};

/** Manage › Settings, once the rules have locked. */
export const Locked: Story = {
  args: {
    note: 'Rules locked when Matchweek 1 kicked off, so the table stays fair.',
    rules: [
      { label: 'Competition', value: 'Premier League 2026/27' },
      { label: 'Picks', value: 'Home or Away · a draw counts for away' },
      { label: 'Points', value: '1 point per correct pick · 0 points for a missed pick' },
    ],
  },
};

import { fn } from 'storybook/test';

import { OptionItem } from './OptionItem.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Overlay/OptionItem',
  component: OptionItem,
  args: {
    label: 'Correct score',
    description: 'Change the score the data feed gave',
    onClick: fn(),
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof OptionItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Danger: Story = {
  args: {
    kind: 'danger',
    label: 'Void match',
    description: 'Nobody gets a point for it. You will be asked to confirm.',
  },
};

export const Stress: Story = {
  args: {
    label: 'Use the data feed again for this match and drop the correction',
    description:
      'The score goes back to what the data feed says, and everyone’s points for this match are worked out again.',
  },
  globals: { viewport: { value: 'narrow' } },
};

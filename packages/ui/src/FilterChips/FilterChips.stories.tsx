import { expect, fn, userEvent } from 'storybook/test';

import { FilterChips } from './FilterChips.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const leagues = [
  { value: 'all', label: 'All' },
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
] as const;

const meta = {
  title: 'Form/FilterChips',
  component: FilterChips,
  args: { legend: 'Show leagues', options: leagues, defaultValue: 'all', onChange: fn() },
} satisfies Meta<typeof FilterChips>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    // A radio group: Tab lands on the checked chip, arrows move and select.
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'All' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'Private' })).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('private');
  },
};

/** Chips keep their own width: in a narrow space they wrap to a new line, never cut short. */
export const Stress: Story = {
  args: {
    options: [
      { value: 'all', label: 'All' },
      { value: 'mine', label: 'Leagues I run' },
      { value: 'public', label: 'Public leagues to join' },
      { value: 'finished', label: 'Finished' },
    ],
  },
  globals: { viewport: { value: 'narrow' } },
};

import { FormBars } from './FormBars.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Table/FormBars',
  component: FormBars,
  args: { points: [9, 7, 8, 6, 10], label: 'Last 5' },
} satisfies Meta<typeof FormBars>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A missed week shows as an empty dashed outline; zero points as a sliver. */
export const MissedAndZero: Story = { args: { points: [6, null, 0, 8, 5] } };

/** Early in the season there are fewer than five weeks. */
export const FewWeeks: Story = { args: { points: [7, 9] } };

/** Every week a perfect or empty score. */
export const Stress: Story = { args: { points: [10, 10, 0, 0, null] } };

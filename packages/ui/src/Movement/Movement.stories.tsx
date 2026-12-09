import { Movement } from './Movement.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Table/Movement',
  component: Movement,
  args: { change: 2 },
} satisfies Meta<typeof Movement>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Up: Story = {};
export const Down: Story = { args: { change: -1 } };
export const Same: Story = { args: { change: 0 } };

/** Big jumps early in the season. */
export const Stress: Story = { args: { change: -27 } };

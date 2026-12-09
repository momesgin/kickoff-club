import { fn } from 'storybook/test';

import { SheetItem } from './SheetItem.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Overlay/SheetItem',
  component: SheetItem,
  args: { children: 'Office Picks', onClick: fn() },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof SheetItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Current: Story = { args: { children: 'Sunday League', current: true } };

export const Danger: Story = { args: { children: 'Remove from pool', kind: 'danger' } };

export const Stress: Story = {
  args: { children: 'The Thursday Night Five-a-Side Prophets of Doom', current: true },
  globals: { viewport: { value: 'narrow' } },
};

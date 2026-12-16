import { fn } from 'storybook/test';

import { PoolLogo } from '../PoolLogo/PoolLogo.tsx';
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

/** A round in the Results round list: who won it and how you did. */
export const WithDetail: Story = {
  args: { children: 'Matchweek 14', detail: 'Won by Kaveh · you 8 of 10', current: true },
};

/** A pool in the switcher, with its logo before its name. */
export const WithLeading: Story = {
  args: {
    children: 'Sunday League',
    current: true,
    leading: <PoolLogo fallback="premier-league" />,
  },
};

export const Danger: Story = { args: { children: 'Remove from league', kind: 'danger' } };

export const Stress: Story = {
  args: {
    children: 'The Thursday Night Five-a-Side Prophets of Doom',
    detail: 'Won by Bartholomew Featherstonehaugh and 3 others · you 10 of 10',
    current: true,
  },
  globals: { viewport: { value: 'narrow' } },
};

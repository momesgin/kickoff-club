import { expect, fn, userEvent } from 'storybook/test';

import { MemberRow } from './MemberRow.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Lists/MemberRow',
  component: MemberRow,
  args: { name: 'Ali Fard', meta: 'Joined 22 Aug', onOptions: fn() },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof MemberRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Player: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Options for Ali Fard' }));
    await expect(args.onOptions).toHaveBeenCalledOnce();
  },
};

export const CoAdmin: Story = { args: { name: 'Kaveh', kind: 'co-admin' } };

export const Placeholder: Story = {
  args: { name: 'Sal Toosi', meta: 'Imported, not joined yet', kind: 'placeholder' },
};

export const Left: Story = {
  args: { name: 'Majid', meta: 'Left on 3 Nov · past points kept', kind: 'left' },
};

export const You: Story = { args: { name: 'Mo', meta: 'Admin · joined 20 Aug', you: true } };

/** What players see: the list without the ⋮ menu. */
export const ReadOnly: Story = { args: { onOptions: undefined } };

export const Stress: Story = {
  args: {
    name: 'Michael Maunder-Fitzgerald the Third',
    meta: 'Imported from Matchweek 1–14 screenshots, not joined yet',
    kind: 'placeholder',
  },
  globals: { viewport: { value: 'narrow' } },
};

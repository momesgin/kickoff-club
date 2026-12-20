import { useState } from 'react';
import { expect, userEvent } from 'storybook/test';

import { ScoreInput } from './ScoreInput.tsx';

import type { ScoreValue } from './ScoreInput.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/ScoreInput',
  component: ScoreInput,
  args: { homeName: 'Brentford', awayName: 'Newcastle', value: { home: null, away: null } },
  render: function Render(args) {
    const [value, setValue] = useState<ScoreValue>(args.value);
    return <ScoreInput {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof ScoreInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Brentford goals' }), '3');
    // No goal count starts with 3 and has two digits, so the away box takes the next one.
    await userEvent.keyboard('1');
    await expect(canvas.getByRole('textbox', { name: 'Newcastle goals' })).toHaveValue('1');
  },
};

export const Filled: Story = { args: { value: { home: 2, away: 1 } } };

export const Locked: Story = { args: { value: { home: 0, away: 0 }, disabled: true } };

/** Long names only change the labels; two-digit scores keep the boxes the same width. */
export const Stress: Story = {
  args: {
    homeName: 'Wolverhampton Wanderers Football Club',
    awayName: 'Brighton and Hove Albion',
    value: { home: 20, away: 12 },
  },
  globals: { viewport: { value: 'narrow' } },
};

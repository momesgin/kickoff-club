import { useState } from 'react';
import { expect, userEvent } from 'storybook/test';

import { ScoreStepper } from './ScoreStepper.tsx';

import type { ScoreValue } from '../ScoreInput/ScoreInput.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/ScoreStepper',
  component: ScoreStepper,
  args: { homeName: 'Brentford', awayName: 'Newcastle', value: { home: 2, away: 1 } },
  render: function Render(args) {
    const [value, setValue] = useState<ScoreValue>(args.value);
    return <ScoreStepper {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof ScoreStepper>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A picked score: plus on top, minus below, with room around the number. */
export const Picked: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Brentford goals, increase' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Newcastle goals, decrease' }));
    await expect(canvas.getByRole('textbox', { name: 'Brentford goals' })).toHaveValue('3');
    await expect(canvas.getByRole('textbox', { name: 'Newcastle goals' })).toHaveValue('0');
    await expect(canvas.getByRole('button', { name: 'Newcastle goals, decrease' })).toBeDisabled();
  },
};

/** No pick yet: short capsules with a dash. The match row starts the pick. */
export const Empty: Story = { args: { value: { home: null, away: null } } };

export const Locked: Story = { args: { value: { home: 0, away: 0 }, disabled: true } };

/** Two-digit scores keep the capsules the same width; long names only change the labels. */
export const Stress: Story = {
  args: {
    homeName: 'Wolverhampton Wanderers Football Club',
    awayName: 'Brighton and Hove Albion',
    value: { home: 20, away: 12 },
  },
  globals: { viewport: { value: 'narrow' } },
};

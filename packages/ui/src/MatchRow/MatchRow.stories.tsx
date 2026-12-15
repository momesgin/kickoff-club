import { expect, fn, userEvent } from 'storybook/test';

import { MatchRow } from './MatchRow.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/MatchRow',
  component: MatchRow,
  args: {
    home: { name: 'Arsenal', colour: '#db0007' },
    away: { name: 'Everton', colour: '#003399' },
    onChange: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 'var(--size-input)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MatchRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open for picks: just the toggle, no status line. */
export const Open: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByText('Arsenal'));
    await expect(args.onChange).toHaveBeenLastCalledWith('home');
  },
};

export const Locked: Story = {
  args: { status: 'locked', defaultValue: 'away', note: 'Kicked off 15:00. Your pick is sealed.' },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group');
    await expect(group).toHaveAccessibleDescription(
      'Locked Kicked off 15:00. Your pick is sealed.',
    );
    for (const radio of canvas.getAllByRole('radio')) await expect(radio).toBeDisabled();
  },
};

export const Postponed: Story = {
  args: { status: 'postponed', note: 'New date to be confirmed' },
};

/** A pick that couldn't be saved yet: the note takes the warning colour. */
export const NotSaved: Story = {
  args: { defaultValue: 'home', note: 'Not saved yet. Trying again.', noteTone: 'warning' },
};

/** Long names and a long note wrap under the toggle at 320px. */
export const Stress: Story = {
  args: {
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    status: 'postponed',
    note: 'Moved because of the cup replay. Picks for this match will open again once the new date is set.',
  },
  globals: { viewport: { value: 'narrow' } },
};

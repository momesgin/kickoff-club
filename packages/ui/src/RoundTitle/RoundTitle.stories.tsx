import { useState } from 'react';
import { expect, fn, userEvent } from 'storybook/test';

import { Icon } from '../Icon/Icon.tsx';
import { RoundTitle } from './RoundTitle.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Nav/RoundTitle',
  component: RoundTitle,
  args: {
    title: 'Matchweek 14',
    state: 'final',
    previous: { href: '#13', label: 'Matchweek 13' },
    next: { href: '#15', label: 'Matchweek 15' },
    onOpen: fn(),
  },
} satisfies Meta<typeof RoundTitle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Finished: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Matchweek 14' }));
    await expect(args.onOpen).toHaveBeenCalledOnce();
    await expect(canvas.getByRole('link', { name: 'Previous: Matchweek 13' })).toBeVisible();
  },
};

export const Live: Story = { args: { state: 'live' } };

/** Live, with an info button next to the badge, as on Results. */
export const LiveWithInfo: Story = {
  args: {
    state: 'live',
    stateInfo: (
      <button type="button" aria-label="About live scores">
        <Icon name="info" />
      </button>
    ),
  },
};

/** No match on now, but some still to come that week. */
export const InProgress: Story = { args: { state: 'ongoing' } };

/** The round still being picked: the latest one, so there is no next arrow. */
export const Sealed: Story = { args: { state: 'sealed', next: undefined } };

/** On the dark header, as on phones. */
export const OnHeader: Story = {
  globals: { viewport: { value: 'phone' } },
  render: function OnHeader(args) {
    const [open, setOpen] = useState(false);
    return (
      <div
        style={{
          padding: '0.5rem',
          color: 'var(--color-text-on-header)',
          background: 'var(--color-bg-header-start)',
        }}
      >
        <RoundTitle
          {...args}
          expanded={open}
          onOpen={() => {
            setOpen(!open);
          }}
        />
      </div>
    );
  },
};

export const Stress: Story = {
  args: { title: 'Quarter-final second legs', stateLabel: 'Finished after extra time' },
  globals: { viewport: { value: 'narrow' } },
};

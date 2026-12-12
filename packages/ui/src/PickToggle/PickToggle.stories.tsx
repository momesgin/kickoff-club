import { useState } from 'react';
import { expect, fn, userEvent } from 'storybook/test';

import { sampleLogo } from '../shared/sample-logos.ts';
import { PickToggle } from './PickToggle.tsx';

import type { Pick } from './PickToggle.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/PickToggle',
  component: PickToggle,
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
} satisfies Meta<typeof PickToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoPick: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Arsenal vs Everton' })).toBeVisible();
    for (const radio of canvas.getAllByRole('radio')) await expect(radio).not.toBeChecked();
  },
};

export const HomePicked: Story = { args: { defaultValue: 'home' } };

export const AwayPicked: Story = { args: { defaultValue: 'away' } };

export const Clicking: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByText('Everton'));
    await expect(canvas.getByRole('radio', { name: 'Everton' })).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('away');
  },
};

export const Keyboard: Story = {
  args: { defaultValue: 'away' },
  play: async ({ args, canvas }) => {
    // A radio group: Tab lands on the pick, arrows move it.
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Everton' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(canvas.getByRole('radio', { name: 'Arsenal' })).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('home');
  },
};

/** One team has a logo the pool's admin uploaded (#211); the other keeps its shirt. */
export const WithLogo: Story = {
  args: {
    home: { name: 'Arsenal', colour: '#db0007', logo: sampleLogo('#db0007', 'A') },
    defaultValue: 'home',
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('radio', { name: 'Arsenal' })).toBeChecked();
    await expect(canvasElement.querySelectorAll('img')).toHaveLength(1);
  },
};

export const WithDraw: Story = {
  args: { format: 'home-draw-away', defaultValue: 'draw' },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('radio')).toHaveLength(3);
    await expect(canvas.getByRole('radio', { name: 'Draw' })).toBeChecked();
  },
};

/** After kickoff the pick still shows but nothing can change. */
export const Locked: Story = {
  args: { defaultValue: 'home', locked: true },
  play: async ({ args, canvas }) => {
    for (const radio of canvas.getAllByRole('radio')) await expect(radio).toBeDisabled();
    await userEvent.click(canvas.getByText('Everton'));
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};

/** Dark and white kits get an outline on the picked box (white on lime in dark mode). */
export const HardKits: Story = {
  args: {
    home: { name: 'Fulham', colour: '#ffffff' },
    away: { name: 'Newcastle', colour: '#241f20' },
    defaultValue: 'away',
  },
};

export const Controlled: Story = {
  render: function Render(args) {
    const [pick, setPick] = useState<Pick | null>(null);
    return <PickToggle {...args} value={pick} onChange={setPick} />;
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('Arsenal'));
    await expect(canvas.getByRole('radio', { name: 'Arsenal' })).toBeChecked();
  },
};

/** Home stays on the left on a right-to-left page. */
export const RightToLeft: Story = {
  args: { defaultValue: 'home' },
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const home = canvas.getByText('Arsenal').getBoundingClientRect();
    const away = canvas.getByText('Everton').getBoundingClientRect();
    await expect(home.left).toBeLessThan(away.left);
  },
};

/** Long names truncate at 320px, with the draw option taking its share. */
export const Stress: Story = {
  args: {
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    format: 'home-draw-away',
    defaultValue: 'away',
  },
  globals: { viewport: { value: 'narrow' } },
};

import { useState } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { SegmentedControl } from './SegmentedControl.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const themes = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

const meta = {
  title: 'Form/SegmentedControl',
  component: SegmentedControl,
  args: { legend: 'Theme', options: themes, defaultValue: 'system', onChange: fn() },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 'var(--size-input)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ args, canvas }) => {
    // A radio group: Tab lands on the checked option, arrows move and select.
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'System' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'Light' })).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('light');
  },
};

export const Controlled: Story = {
  render: function Render(args) {
    const [value, setValue] = useState<string>('dark');
    return (
      <SegmentedControl {...args} defaultValue={undefined} value={value} onChange={setValue} />
    );
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText('System'));
    await expect(canvas.getByRole('radio', { name: 'System' })).toBeChecked();
  },
};

/**
 * The picked box slides to the chosen segment with the team pick's movement (PickToggle). Use the
 * theme switch in the toolbar for dark; `MotionDark` opens in it.
 */
export const Motion: Story = {
  play: async ({ canvas, canvasElement }) => {
    const thumb = canvasElement.querySelector<HTMLElement>('[aria-hidden="true"]');
    if (!thumb) throw new Error('no picked box');
    await expect(getComputedStyle(thumb).transitionDuration).toMatch(/0\.32s/);
    const dark = canvas.getByText('Dark').closest('label');
    if (!dark) throw new Error('no Dark segment');
    await userEvent.click(dark);
    // Once it settles, the box sits exactly behind the chosen segment.
    await waitFor(async () => {
      const box = thumb.getBoundingClientRect();
      const segment = dark.getBoundingClientRect();
      await expect(Math.round(box.left)).toBe(Math.round(segment.left));
      await expect(Math.round(box.width)).toBe(Math.round(segment.width));
    });
  },
};

export const MotionDark: Story = { ...Motion, globals: { theme: 'Dark' } };

export const WithLegend: Story = { args: { showLegend: true, legend: 'Who can see picks' } };

export const DisabledOption: Story = {
  args: {
    legend: 'Scoring',
    defaultValue: 'win',
    options: [
      { value: 'win', label: '1 per win' },
      { value: 'exact', label: 'Exact score', disabled: true },
    ],
  },
};

/** Long labels wrap inside their segment at 320px. */
export const Stress: Story = {
  args: {
    legend: 'Deadline',
    defaultValue: 'first',
    options: [
      { value: 'first', label: 'First kickoff of the matchweek' },
      { value: 'each', label: 'Each match' },
      { value: 'friday', label: 'Friday noon' },
    ],
  },
  globals: { viewport: { value: 'narrow' } },
};

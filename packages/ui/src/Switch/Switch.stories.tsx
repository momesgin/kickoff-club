import { expect, userEvent } from 'storybook/test';

import { Switch } from './Switch.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Form/Switch',
  component: Switch,
  args: { label: 'Weekly reminder email' },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Off: Story = {
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('switch', { name: 'Weekly reminder email' });
    await expect(toggle).not.toBeChecked();
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(toggle).toBeChecked();
  },
};

/** On is lime in both themes. */
export const On: Story = { args: { defaultChecked: true } };

export const Disabled: Story = { args: { disabled: true, defaultChecked: true } };

/** In a settings row the text sits elsewhere; the label is kept for screen readers. */
export const HiddenLabel: Story = { args: { hideLabel: true } };

export const Stress: Story = {
  args: {
    label: 'Email me every Friday with my picks and a reminder before the first kickoff',
    defaultChecked: true,
  },
  globals: { viewport: { value: 'narrow' } },
};

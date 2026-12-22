import { expect, userEvent } from 'storybook/test';

import { TextField } from './TextField.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Form/TextField',
  component: TextField,
  args: { label: 'League name', placeholder: 'Sunday League' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 'var(--size-input)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    // Clicking the label focuses the input, and typing works.
    await userEvent.click(canvas.getByText('League name'));
    const input = canvas.getByRole('textbox', { name: 'League name' });
    await expect(input).toHaveFocus();
    await userEvent.type(input, 'Friday Five');
    await expect(input).toHaveValue('Friday Five');
  },
};

export const WithHint: Story = {
  args: { hint: 'Up to 40 characters. Players see this everywhere.', maxLength: 40 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveAccessibleDescription(
      'Up to 40 characters. Players see this everywhere.',
    );
  },
};

export const WithError: Story = {
  args: {
    defaultValue: 'Fr',
    hint: 'Up to 40 characters.',
    error: 'League names need at least 3 characters.',
  },
  play: async ({ canvas }) => {
    const input = canvas.getByRole('textbox');
    await expect(input).toBeInvalid();
    await expect(input).toHaveAccessibleDescription(
      'Up to 40 characters. League names need at least 3 characters.',
    );
  },
};

/** A field the player just asked to type in, like the join field on Your pools (#209). */
export const FocusOnMount: Story = {
  args: { focusOnMount: true, defaultValue: 'Sunday League' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox')).toHaveFocus();
  },
};

/** The label is for screen readers only, e.g. inside a settings row that already names it. */
export const HiddenLabel: Story = {
  args: { hideLabel: true, hint: 'Up to 40 characters.' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'League name' })).toBeInTheDocument();
  },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'Sunday League' } };

export const Email: Story = {
  args: { label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'you@example.com' },
};

/** Long label, hint and value at 320px with text at 200%. */
export const Stress: Story = {
  args: {
    label: 'What should players call this league when they invite their friends?',
    hint: 'Players see this name in every email, on the table and in the matchweek recap.',
    error: 'That name is already used by another league you run. Pick something different.',
    defaultValue: 'The Very Long Sunday Morning Friends League Name',
  },
  decorators: [
    (Story) => (
      <div style={{ fontSize: '200%' }}>
        <Story />
      </div>
    ),
  ],
  globals: { viewport: { value: 'narrow' } },
};

import { expect, fn, userEvent } from 'storybook/test';

import { CodeInput } from './CodeInput.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Form/CodeInput',
  component: CodeInput,
  args: {
    label: 'Sign-in code',
    hint: 'We emailed a 6-digit code to you@example.com.',
    onValueChange: fn(),
    onComplete: fn(),
    onFill: fn(),
  },
} satisfies Meta<typeof CodeInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ args, canvas }) => {
    const input = canvas.getByRole('textbox', { name: 'Sign-in code' });
    await userEvent.type(input, '48a1');
    // Letters are ignored.
    await expect(input).toHaveValue('481');
    await userEvent.type(input, '207');
    await expect(args.onComplete).toHaveBeenCalledOnce();
    await expect(args.onComplete).toHaveBeenCalledWith('481207');
    await expect(args.onFill).not.toHaveBeenCalled();
  },
};

/** Pasting "123 456" from an email keeps just the digits. */
export const Paste: Story = {
  play: async ({ args, canvas }) => {
    const input = canvas.getByRole('textbox');
    await userEvent.click(input);
    await userEvent.paste('123 456');
    await expect(input).toHaveValue('123456');
    await expect(args.onComplete).toHaveBeenCalledWith('123456');
    await expect(args.onFill).toHaveBeenCalledOnce();
    await expect(args.onFill).toHaveBeenCalledWith('123456');
  },
};

export const PartlyFilled: Story = { args: { defaultValue: '481' } };

export const WithError: Story = {
  args: { defaultValue: '481207', error: 'That code has expired. We sent you a new one.' },
};

export const Disabled: Story = { args: { defaultValue: '481207', disabled: true } };

export const Narrow: Story = {
  args: { defaultValue: '481207' },
  globals: { viewport: { value: 'narrow' } },
};

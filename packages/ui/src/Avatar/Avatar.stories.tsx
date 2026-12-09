import { expect } from 'storybook/test';

import { Avatar } from './Avatar.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Atoms/Avatar',
  component: Avatar,
  args: { name: 'Mo', size: 'md', you: false },
  argTypes: { size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] } },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Your own avatar is lime, so you spot yourself in a list. */
export const You: Story = { args: { you: true } };

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: 'var(--space-12)', alignItems: 'center' }}>
      {(['sm', 'md', 'lg'] as const).map((size) => (
        <span key={size} style={{ display: 'flex', gap: 'var(--space-8)' }}>
          <Avatar {...args} size={size} />
          <Avatar {...args} size={size} you />
        </span>
      ))}
    </div>
  ),
};

/** Initials from many kinds of names, including accents, scripts without case and emoji. */
export const Stress: Story = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-8)' }}>
      {[
        'Mo',
        'Sal Toosi',
        'ali a',
        'Élodie Ørsted',
        'Mary-Jane Watson Parker',
        '김민준',
        'محمد',
        '⚽ Killa',
        'A',
        '',
      ].map((name) => (
        <Avatar key={name} name={name} labelled />
      ))}
    </div>
  ),
  globals: { viewport: { value: 'narrow' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Sal Toosi' })).toHaveTextContent('ST');
  },
};

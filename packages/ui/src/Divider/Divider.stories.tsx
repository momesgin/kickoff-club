import { expect } from 'storybook/test';

import { Divider } from './Divider.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Layout/Divider',
  component: Divider,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 'var(--size-input)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Divider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('separator')).toBeInTheDocument();
  },
};

/** The kickoff-time header above a group of matches on My picks. */
export const DateHeader: Story = {
  args: { label: 'Sat 13 Dec · 15:00', as: 'h3' },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { level: 3, name: 'Sat 13 Dec · 15:00' }),
    ).toBeVisible();
  },
};

/** A long label wraps between the lines at 320px; the lines keep a minimum length. */
export const Stress: Story = {
  args: { label: 'Wednesday 31 December · 19:45 · Rearranged from matchweek 9' },
  globals: { viewport: { value: 'narrow' } },
};

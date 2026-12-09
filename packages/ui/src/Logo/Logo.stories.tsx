import { expect } from 'storybook/test';

import { Logo } from './Logo.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** The brand tone is for dark surfaces, so those stories sit on the header colour. */
const onHeader = (Story: () => React.ReactNode) => (
  <div
    style={{
      display: 'inline-block',
      padding: 'var(--space-16)',
      borderRadius: 'var(--radius-lg)',
      background: 'var(--color-bg-header-start)',
    }}
  >
    <Story />
  </div>
);

const meta = {
  title: 'Atoms/Logo',
  component: Logo,
  args: { tone: 'brand', size: 'md', wordmark: false },
  argTypes: {
    tone: { control: 'inline-radio', options: ['brand', 'mono'] },
    size: { control: 'inline-radio', options: ['md', 'lg'] },
  },
} satisfies Meta<typeof Logo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mark: Story = {
  decorators: [onHeader],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Kickoff Club' })).toBeVisible();
  },
};

export const WithWordmark: Story = {
  args: { wordmark: true },
  decorators: [onHeader],
  play: async ({ canvas }) => {
    // The visible words name the logo; the mark is not announced a second time.
    await expect(canvas.getByText('Kickoff Club')).toBeVisible();
    await expect(canvas.queryByRole('img')).toBeNull();
  },
};

export const Large: Story = {
  args: { size: 'lg', wordmark: true },
  decorators: [onHeader],
};

/** One colour on a plain page: black in the light theme, white in the dark theme. */
export const Mono: Story = {
  args: { tone: 'mono', wordmark: true },
};

/** At 320px the wordmark stays on one line next to the mark. */
export const Narrow: Story = {
  args: { wordmark: true, size: 'lg' },
  decorators: [onHeader],
  globals: { viewport: { value: 'narrow' } },
};

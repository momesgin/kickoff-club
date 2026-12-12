import { PoolLogo } from './PoolLogo.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Atoms/PoolLogo',
  component: PoolLogo,
  decorators: [
    (Story) => (
      <div
        style={{
          inlineSize: 'var(--space-64)',
          blockSize: 'var(--space-64)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PoolLogo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The Premier League default: the trophy on dark purple. */
export const PremierLeague: Story = { args: { fallback: 'premier-league' } };

/** The Champions League default: a filled star on dark navy. */
export const ChampionsLeague: Story = { args: { fallback: 'champions-league' } };

/** Other competitions: the trophy on the usual tile colour. */
export const Plain: Story = { args: { fallback: 'plain' } };

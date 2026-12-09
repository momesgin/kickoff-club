import { FileRow } from './FileRow.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Lists/FileRow',
  component: FileRow,
  args: { title: 'Matchweek 14 picks', detail: 'Reading the grid…', status: 'reading' },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof FileRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reading: Story = {};

export const Read: Story = {
  args: { title: 'Table after Matchweek 14', detail: '10 players read', status: 'read' },
};

export const Check: Story = {
  args: {
    title: 'Matchweek 13 picks',
    detail: '10 players × 10 matches · 1 cell to check',
    status: 'check',
  },
};

export const Stress: Story = {
  args: {
    title: 'WhatsApp Image 2026-08-22 at 21.14.07 (picks grid, Matchweek 1)',
    detail: '12 players × 10 matches · 4 cells to check, 1 name not matched to a player',
    status: 'check',
  },
  globals: { viewport: { value: 'narrow' } },
};

import { expect } from 'storybook/test';

import { SeasonTable } from './SeasonTable.tsx';

import type { StandingRow } from './SeasonTable.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const pool: StandingRow[] = [
  { id: 'mo', name: 'Mo', rank: 1, change: 2, form: [9, 7, 8, 6, 10], points: 87, you: true },
  { id: 'kaveh', name: 'Kaveh', rank: 2, change: -1, form: [8, 7, 9, 6, 7], points: 85 },
  { id: 'ali', name: 'Ali A', rank: 3, change: -1, form: [6, 8, 7, 7, 8], points: 82 },
  { id: 'sara', name: 'Sara', rank: 4, change: 0, form: [7, null, 9, 8, 6], points: 79 },
  { id: 'reza', name: 'Reza', rank: 5, change: 1, form: [5, 6, 8, 7, 9], points: 76 },
  { id: 'nima', name: 'Nima', rank: 6, change: -1, form: [4, 6, 5, 6, 3], points: 70 },
];

const meta = {
  title: 'Table/SeasonTable',
  component: SeasonTable,
  args: { rows: pool, caption: 'Season table after matchweek 14' },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof SeasonTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Phone: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('table', { name: 'Season table after matchweek 14' }),
    ).toBeVisible();
    await expect(canvas.getByRole('rowheader', { name: 'Mo (you)' })).toBeVisible();
  },
};

/** Equal points share a rank, shown as "=2"; the next rank skips (no 3rd). */
export const Ties: Story = {
  args: {
    rows: [
      { id: 'a', name: 'Kaveh', rank: 1, change: 0, form: [8, 7, 9, 6, 7], points: 85 },
      {
        id: 'b',
        name: 'Mo',
        rank: 2,
        tied: true,
        change: 1,
        form: [9, 7, 8, 6, 6],
        points: 82,
        you: true,
      },
      {
        id: 'c',
        name: 'Ali A',
        rank: 2,
        tied: true,
        change: -1,
        form: [6, 8, 7, 7, 8],
        points: 82,
      },
      { id: 'd', name: 'Sara', rank: 4, change: 0, form: [7, null, 9, 8, 6], points: 79 },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText('=2')).toHaveLength(2);
    await expect(canvas.getAllByText('2, tied')).toHaveLength(2);
  },
};

/** Desktop has room for this week's points and the gap to the leader. */
export const DesktopWithRoundAndGap: Story = {
  args: {
    showRound: true,
    showGap: true,
    rows: pool.map((row) => ({ ...row, roundPoints: row.form.at(-1) ?? 0, gap: 87 - row.points })),
  },
  globals: { viewport: { value: 'desktop' } },
};

const firstNames = [
  'Mo',
  'Kaveh',
  'Ali A',
  'Sara',
  'Reza',
  'Nima',
  'Leila',
  'Omid',
  'Shirin',
  'Babak',
];

/** A big pool: 30 players, a few tied, you in the middle. */
export const ThirtyPlayers: Story = {
  args: {
    rows: Array.from({ length: 30 }, (_, index): StandingRow => {
      const points = 120 - index * 3 - (index % 4 === 1 ? 0 : 1);
      return {
        id: `p${String(index)}`,
        name: `${firstNames[index % firstNames.length] ?? 'Player'} ${String(index + 1)}`,
        rank: index + 1,
        change: (index % 5) - 2,
        form: [7, 8, (index * 3) % 11, 6, index % 3 === 0 ? null : 9],
        points,
        you: index === 14,
      };
    }),
  },
};

/** Long names truncate with an ellipsis at 320px; numbers never wrap. */
export const Stress: Story = {
  args: {
    rows: [
      {
        id: 'long',
        name: 'Michael Maunder-Fitzgerald the Third',
        rank: 12,
        tied: true,
        change: -11,
        form: [10, 0, null, 10, 3],
        points: 380,
        you: true,
      },
      { id: 'b', name: 'محمد رضا', rank: 13, change: 3, form: [1, 2, 3], points: 999 },
    ],
  },
  globals: { viewport: { value: 'narrow' } },
};

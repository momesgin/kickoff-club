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

/** A page of a big league (#449): the top rows, then you and the players either side of you. */
export const AroundYou: Story = {
  args: {
    rows: pool.slice(1, 4).map((row) => ({ ...row, you: false })),
    aroundYou: [
      { id: 'p135', name: 'Lena', rank: 135, change: 3, form: [5, 6, 4, 7, 5], points: 41 },
      { id: 'p136', name: 'Omar', rank: 136, change: -2, form: [4, 5, 6, 5, 6], points: 40 },
      {
        id: 'p137',
        name: 'Mo',
        rank: 137,
        change: 1,
        form: [6, 4, 5, 5, 4],
        points: 39,
        you: true,
      },
      { id: 'p138', name: 'Jo', rank: 138, change: 0, form: [3, 6, 5, 4, 6], points: 38 },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Your place')).toBeVisible();
    await expect(canvas.getByRole('rowheader', { name: 'Mo (you)' })).toBeVisible();
  },
};

/** A score league (#469): exact scores and other right results before the points. */
export const ScoreLeague: Story = {
  args: {
    showCounts: true,
    rows: [
      { id: '1', name: 'Neda', rank: 1, form: [6, 4, 7, 3, 5], points: 41, exact: 9, results: 14 },
      {
        id: '2',
        name: 'Mo',
        rank: 2,
        form: [3, 5, 2, 6, 4],
        points: 36,
        exact: 8,
        results: 12,
        you: true,
      },
    ],
  },
};

/** Names that open the page comparing you with the player (#597). Your own has no link. */
export const LinkedNames: Story = {
  args: { rows: pool.map((row) => (row.you === true ? row : { ...row, href: `#${row.id}` })) },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('link', { name: 'Mo' })).toBeNull();
    await expect(canvas.getAllByRole('link').length).toBe(pool.length - 1);
  },
};

/** The phone layout (#521): rank, player and points, with the counts on a grey line. */
export const CompactScoreLeague: Story = {
  args: {
    compact: true,
    showCounts: true,
    rows: [
      {
        id: '1',
        name: 'Neda',
        rank: 1,
        change: 1,
        form: [6, 4, 7, 3, 5],
        points: 41,
        exact: 9,
        results: 14,
      },
      {
        id: '2',
        name: 'Mo',
        rank: 2,
        change: -1,
        form: [3, 5, 2, 6, 4],
        points: 36,
        exact: 8,
        results: 12,
        you: true,
      },
      {
        id: '3',
        name: 'A very long player name that has to be cut short',
        rank: 3,
        change: 0,
        form: [2, 2, 2, 2, 2],
        points: 20,
        exact: 2,
        results: 14,
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('columnheader', { name: 'Last 5' })).toBeNull();
    await expect(canvas.getByText('9 exact · 14 results')).toBeVisible();
  },
};

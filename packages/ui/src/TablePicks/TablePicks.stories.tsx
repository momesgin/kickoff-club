import { expect } from 'storybook/test';

import { TablePicks } from './TablePicks.tsx';

import type { TablePicksMatch, TablePicksRow } from './TablePicks.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const team = (code: string, name: string, colour: string) => ({ code, name, colour });

const matches: TablePicksMatch[] = [
  {
    id: 'm1',
    home: team('AVL', 'Aston Villa', '#670e36'),
    away: team('LEE', 'Leeds', '#ffffff'),
    line: '1–1',
    label: 'Aston Villa 1–1 Leeds, full time',
  },
  {
    id: 'm2',
    home: team('ARS', 'Arsenal', '#ef0107'),
    away: team('CHE', 'Chelsea', '#034694'),
    line: '2–0',
    label: 'Arsenal 2–0 Chelsea, full time',
  },
  {
    id: 'm3',
    home: team('LIV', 'Liverpool', '#c8102e'),
    away: team('TOT', 'Tottenham', '#132257'),
    line: '1–0',
    label: 'Liverpool 1–0 Tottenham, live',
  },
  {
    id: 'm4',
    home: team('WOL', 'Wolves', '#fdb913'),
    away: team('WHU', 'West Ham', '#7a263a'),
    line: '07:00',
    label: 'Wolves v West Ham, Sun 07:00',
  },
];

const rows: TablePicksRow[] = [
  {
    id: 'mo',
    name: 'Mo',
    you: true,
    week: 2,
    picks: {
      m1: { side: 'away', outcome: 'right' },
      m2: { side: 'home', outcome: 'right' },
      m3: { side: 'home' },
    },
  },
  {
    id: 'kaveh',
    name: 'Kaveh',
    week: 1,
    picks: {
      m1: { side: 'away', outcome: 'right' },
      m2: { side: 'away', outcome: 'wrong' },
      m3: { side: 'away' },
      m4: { side: 'home' },
    },
  },
  {
    id: 'michael',
    name: 'Michael Maunder',
    week: 0,
    picks: { m1: { side: 'home', outcome: 'wrong' }, m2: { side: 'away', outcome: 'wrong' } },
  },
];

const meta = {
  title: 'Table/TablePicks',
  component: TablePicks,
  args: { caption: 'Picks in Matchweek 24', matches, rows },
  globals: { viewport: { value: 'desktop' } },
} satisfies Meta<typeof TablePicks>;

export default meta;
type Story = StoryObj<typeof meta>;

/** After the deadline: the team picked, green when it was right, and the week's points. */
export const HomeOrAway: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('table', { name: 'Picks in Matchweek 24' })).toBeVisible();
    await expect(canvas.getAllByText('Leeds, right')).toHaveLength(2);
  },
};

/** A score league shows the typed score: the brand colour for an exact one. */
export const Scores: Story = {
  args: {
    rows: [
      {
        id: 'mo',
        name: 'Mo',
        you: true,
        week: 4,
        picks: {
          m1: { side: 'away', score: { home: 1, away: 1 }, points: 3 },
          m2: { side: 'home', score: { home: 1, away: 0 }, points: 1 },
          m3: { side: 'home', score: { home: 2, away: 0 } },
        },
      },
      {
        id: 'kaveh',
        name: 'Kaveh',
        week: 0,
        picks: { m1: { side: 'home', score: { home: 2, away: 1 }, points: 0 } },
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('1–1, 3 points')).toBeInTheDocument();
  },
};

/** Before the deadline no pick shows: only who is in. */
export const BeforeTheDeadline: Story = {
  args: {
    sealed: true,
    rows: [
      { id: 'mo', name: 'Mo', you: true, picked: 4 },
      { id: 'kaveh', name: 'Kaveh', picked: 2 },
      { id: 'michael', name: 'Michael Maunder', picked: 0 },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('2 of 4 picked')).toBeVisible();
  },
};

/** Stress: twelve matches in a 320px frame scroll sideways inside the card. */
export const Stress: Story = {
  globals: { viewport: { value: 'narrow' } },
  args: {
    matches: Array.from({ length: 12 }, (_, index) => ({
      ...matches[index % matches.length],
      id: `m${String(index)}`,
    })) as TablePicksMatch[],
    rows: [
      {
        id: 'long',
        name: 'A player with a very long name that never shows here',
        week: 12,
        picks: {},
      },
    ],
  },
};

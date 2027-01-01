// A composition story: real components with fake data, not a component (see ./README.md).
import { expect } from 'storybook/test';

import { SeasonTable } from '../SeasonTable/SeasonTable.tsx';
import { TablePicks } from '../TablePicks/TablePicks.tsx';
import styles from './compositions.module.css';

import type { StandingRow } from '../SeasonTable/SeasonTable.tsx';
import type { TablePicksMatch, TablePicksRow } from '../TablePicks/TablePicks.tsx';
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
    home: team('WOL', 'Wolves', '#fdb913'),
    away: team('WHU', 'West Ham', '#7a263a'),
    line: '07:00',
    label: 'Wolves v West Ham, Sun 07:00',
  },
];

const players = ['Mo', 'Kaveh', 'Michael Maunder', 'Amir D', 'Ali Fard'];

const table: StandingRow[] = players.map((name, index) => ({
  id: name,
  name,
  rank: index + 1,
  form: [6, 7, null, 8, 5],
  points: 132 - index * 4,
  gap: index * 4,
  you: index === 0,
}));

const picks: TablePicksRow[] = players.map((name, index) => ({
  id: name,
  name,
  you: index === 0,
  week: index % 3,
  picks: {
    m1: { side: 'away', outcome: 'right' },
    m2: index % 2 === 0 ? { side: 'home', outcome: 'right' } : { side: 'away', outcome: 'wrong' },
  },
}));

const around: StandingRow[] = [
  { id: 'reza', name: 'Reza', rank: 61, form: [1, 2, 3, 4, 5], points: 40, gap: 92 },
];

function TableAndPicks({ withGap }: { withGap: boolean }) {
  return (
    <div className={styles.screen}>
      <div className={styles.sideBySide}>
        <SeasonTable
          rows={table}
          aroundYou={withGap ? around : []}
          caption="Season table after Matchweek 24"
          showGap
          aligned
        />
        <TablePicks
          caption="Picks in Matchweek 24"
          matches={matches}
          rows={picks}
          aroundYou={withGap ? [{ id: 'reza', name: 'Reza', picks: {} }] : []}
        />
      </div>
    </div>
  );
}

const meta = {
  title: 'Compositions/League table and picks',
  component: TableAndPicks,
  args: { withGap: false },
  globals: { viewport: { value: 'desktop' } },
} satisfies Meta<typeof TableAndPicks>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each player's picks sit on the same line as their row in the table. */
const rowsLineUp: Story['play'] = async ({ canvas }) => {
  const tableRows = canvas
    .getByRole('table', { name: 'Season table after Matchweek 24' })
    .querySelectorAll('tr');
  const pickRows = canvas
    .getByRole('table', { name: 'Picks in Matchweek 24' })
    .querySelectorAll('tr');
  await expect(pickRows).toHaveLength(tableRows.length);
  tableRows.forEach((row, index) => {
    const beside = pickRows[index];
    if (!beside) throw new Error(`No picks row ${String(index)}`);
    const a = row.getBoundingClientRect();
    const b = beside.getBoundingClientRect();
    void expect(Math.round(b.top)).toBe(Math.round(a.top));
    void expect(Math.round(b.height)).toBe(Math.round(a.height));
  });
};

export const RowsLineUp: Story = { play: rowsLineUp };

/** A page of a big table: the gap before your place lines up too. */
export const WithYourPlace: Story = { args: { withGap: true }, play: rowsLineUp };

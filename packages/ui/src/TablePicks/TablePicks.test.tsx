import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TablePicks } from './TablePicks.tsx';

import type { TablePicksMatch, TablePicksRow } from './TablePicks.tsx';

const matches: TablePicksMatch[] = [
  {
    id: 'm1',
    home: { code: 'ARS', name: 'Arsenal', colour: '#ef0107' },
    away: { code: 'CHE', name: 'Chelsea', colour: '#034694' },
    line: '2–0',
    label: 'Arsenal 2–0 Chelsea, full time',
  },
  {
    id: 'm2',
    home: { code: 'LIV', name: 'Liverpool', colour: '#c8102e' },
    away: { code: 'TOT', name: 'Tottenham', colour: '#132257' },
    line: '15:00',
    label: 'Liverpool v Tottenham, Sat 15:00',
  },
];

const rows: TablePicksRow[] = [
  {
    id: 'mo',
    name: 'Mo',
    you: true,
    week: 6,
    picks: { m1: { side: 'home', outcome: 'right' }, m2: { side: 'away' } },
  },
  { id: 'kaveh', name: 'Kaveh', week: 0, picks: { m1: { side: 'away', outcome: 'wrong' } } },
];

const bodyRows = () => screen.getAllByRole('row').slice(1);

describe('TablePicks', () => {
  it('is a captioned table with a column per match and the player as each row header', () => {
    render(<TablePicks caption="Picks in Matchweek 24" matches={matches} rows={rows} />);
    expect(screen.getByRole('table', { name: 'Picks in Matchweek 24' })).toBeTruthy();
    for (const name of [
      'Player',
      'Arsenal 2–0 Chelsea, full time',
      'Liverpool v Tottenham, Sat 15:00',
      'Week',
    ]) {
      expect(screen.getByRole('columnheader', { name })).toBeTruthy();
    }
    expect(screen.getByRole('rowheader', { name: 'Mo (you)' })).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'Kaveh' })).toBeTruthy();
  });

  it('shows the team picked, whether it was right, and the week’s points', () => {
    render(<TablePicks caption="Picks" matches={matches} rows={rows} />);
    const [mo, kaveh] = bodyRows();
    if (!mo || !kaveh) throw new Error('two rows expected');
    const moCells = within(mo).getAllByRole('cell');
    expect(moCells.map((cell) => cell.textContent)).toEqual([
      'ARSArsenal, right',
      'TOTTottenham',
      '+6',
    ]);
    expect(
      within(kaveh)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['CHEChelsea, wrong', '·No pick', '0']);
  });

  it('shows a typed score with its points in a score league', () => {
    render(
      <TablePicks
        caption="Picks"
        matches={matches}
        rows={[
          {
            id: 'mo',
            name: 'Mo',
            picks: { m1: { side: 'home', score: { home: 2, away: 0 }, points: 3 } },
          },
        ]}
      />,
    );
    expect(screen.getByText('2–0, 3 points')).toBeTruthy();
  });

  it('shows only who is in before the deadline, never a pick', () => {
    render(
      <TablePicks
        caption="Picks"
        sealed
        matches={matches}
        rows={[
          { id: 'mo', name: 'Mo', picked: 2 },
          { id: 'kaveh', name: 'Kaveh', picked: 1 },
          { id: 'ali', name: 'Ali', picked: 0 },
          { id: 'imported', name: 'Sara' },
        ]}
      />,
    );
    expect(screen.queryByRole('columnheader', { name: 'Week' })).toBeNull();
    expect(bodyRows().map((row) => within(row).getByRole('cell').textContent)).toEqual([
      'In',
      '1 of 2 picked',
      'Still to pick',
      '–Can’t pick',
    ]);
  });

  it('keeps the gap before your place, so the rows still line up with the table', () => {
    render(
      <TablePicks
        caption="Picks"
        matches={matches}
        rows={rows}
        aroundYou={[{ id: 'reza', name: 'Reza', picks: {} }]}
      />,
    );
    expect(screen.getByText('Your place')).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'Reza' })).toBeTruthy();
  });

  it('can be scrolled from the keyboard when a round has more matches than fit', () => {
    render(<TablePicks caption="Picks in Matchweek 24" matches={matches} rows={rows} />);
    const region = screen.getByRole('region', { name: 'Picks in Matchweek 24' });
    expect(region.tabIndex).toBe(0);
  });
});

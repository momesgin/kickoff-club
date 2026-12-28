import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SeasonTable } from './SeasonTable.tsx';

import type { StandingRow } from './SeasonTable.tsx';

const rows: StandingRow[] = [
  { id: 'a', name: 'Kaveh', rank: 1, change: 0, form: [8, 7], points: 85, roundPoints: 7, gap: 0 },
  {
    id: 'b',
    name: 'Mo',
    rank: 2,
    tied: true,
    change: 2,
    form: [9, null],
    points: 82,
    you: true,
    roundPoints: 9,
    gap: 3,
  },
  { id: 'c', name: 'Ali', rank: 2, tied: true, form: [6, 8], points: 82, roundPoints: 6, gap: 3 },
];

const bodyRows = () => screen.getAllByRole('row').slice(1);

describe('SeasonTable', () => {
  it('is a captioned table with the player name as each row header', () => {
    render(<SeasonTable rows={rows} caption="Season table" />);
    expect(screen.getByRole('table', { name: 'Season table' })).toBeTruthy();
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      '#',
      'Player',
      'Last 5',
      'Pts',
    ]);
    // Initials in the avatar are hidden from screen readers, so the row header is just the name.
    for (const name of ['Kaveh', 'Mo (you)', 'Ali']) {
      expect(screen.getByRole('rowheader', { name })).toBeTruthy();
    }
  });

  it('shows ties as "=2" and says "tied"', () => {
    render(<SeasonTable rows={rows} caption="Season table" />);
    const [, mo] = bodyRows();
    expect(mo?.querySelector('[aria-hidden="true"]')?.textContent).toBe('=2');
    expect(mo?.textContent).toContain('2, tied');
  });

  it('highlights your row only', () => {
    render(<SeasonTable rows={rows} caption="Season table" />);
    expect(bodyRows().map((row) => row.className.includes('you'))).toEqual([false, true, false]);
  });

  it('links the names that have somewhere to go', () => {
    const [kaveh, ...others] = rows;
    if (!kaveh) throw new Error('a row');
    render(<SeasonTable rows={[{ ...kaveh, href: '/kaveh' }, ...others]} caption="Season table" />);
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Kaveh']);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/kaveh');
    expect(screen.getByRole('rowheader', { name: 'Kaveh' })).toBeTruthy();
  });

  it('leaves out movement when there is none yet', () => {
    render(<SeasonTable rows={rows} caption="Season table" />);
    const [, , ali] = bodyRows();
    expect(ali?.textContent).not.toMatch(/up|down|no change/);
  });

  it('adds week and gap columns on request', () => {
    render(<SeasonTable rows={rows} caption="Season table" showRound showGap />);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      '#',
      'Player',
      'Last 5',
      'Wk',
      'Gap',
      'Pts',
    ]);
    const [leader, mo] = bodyRows();
    const cells = (row: HTMLElement | undefined) =>
      row === undefined
        ? []
        : within(row)
            .getAllByRole('cell')
            .map((cell) => cell.textContent);
    expect(cells(leader).slice(-3)).toEqual(['+7', '–', '85']);
    expect(cells(mo).slice(-3)).toEqual(['+9', '\u22123', '82']);
  });

  it('shows the rows around you after a gap when you are on another page (#449)', () => {
    render(
      <SeasonTable
        rows={rows.slice(0, 1)}
        aroundYou={rows.slice(1).map((row) => ({ ...row, rank: row.rank + 100 }))}
        caption="Season table"
        showGap
      />,
    );
    const gap = screen.getByRole('cell', { name: 'Your place' });
    expect(gap.getAttribute('colspan')).toBe('5');
    expect(screen.getByRole('rowheader', { name: 'Mo (you)' })).toBeTruthy();
    expect(bodyRows()).toHaveLength(4);
  });

  it('has no gap when every row is on the page', () => {
    render(<SeasonTable rows={rows} caption="Season table" />);
    expect(screen.queryByText('Your place')).toBeNull();
  });

  it('can show exact scores and other right results, for a score league (#469)', () => {
    render(
      <SeasonTable
        caption="Table"
        showCounts
        rows={[{ id: 'a', name: 'Neda', rank: 1, form: [], points: 41, exact: 9, results: 14 }]}
      />,
    );
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      '#',
      'Player',
      'Last 5',
      'Exact',
      'Result',
      'Pts',
    ]);
    expect(screen.getByRole('row', { name: /Neda/ }).textContent).toContain('91441');
  });

  it('shows only rank, player and points when compact (#521)', () => {
    render(
      <SeasonTable
        caption="Table"
        compact
        showCounts
        showRound
        showGap
        rows={[
          {
            id: 'a',
            name: 'Neda',
            rank: 1,
            change: 1,
            form: [6],
            points: 41,
            exact: 9,
            results: 14,
          },
          { id: 'b', name: 'Mo', rank: 2, change: 0, form: [3], points: 36, exact: 8, results: 1 },
        ]}
      />,
    );
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      '#',
      'Player',
      'Pts',
    ]);
    expect(screen.getByText('9 exact · 14 results')).toBeTruthy();
    expect(screen.getByText('8 exact · 1 result')).toBeTruthy();
    expect(screen.getByText('up 1 place')).toBeTruthy();
    expect(screen.queryByText('no change')).toBeNull();
  });

  it('leaves out the counts line when compact without counts', () => {
    render(
      <SeasonTable
        caption="Table"
        compact
        rows={[{ id: 'a', name: 'Neda', rank: 1, form: [6], points: 41, exact: 9, results: 14 }]}
      />,
    );
    expect(screen.queryByText(/exact ·/)).toBeNull();
  });
});

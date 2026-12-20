import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EveryonesPicks } from './EveryonesPicks.tsx';

import type { PlayerPicks, PicksMatch } from './EveryonesPicks.tsx';

const matches: PicksMatch[] = [
  {
    id: 'm1',
    home: { code: 'ARS', name: 'Arsenal', colour: '#DB0007' },
    away: { code: 'CHE', name: 'Chelsea', colour: '#034694' },
  },
  {
    id: 'm2',
    home: { code: 'LIV', name: 'Liverpool', colour: '#C8102E' },
    away: { code: 'MUN', name: 'Man United', colour: '#FFFFFF' },
  },
];

const player = (n: number, overrides: Partial<PlayerPicks> = {}): PlayerPicks => ({
  id: `p${String(n)}`,
  name: `Player ${String(n)}`,
  rank: n,
  correct: 1,
  points: 1,
  picks: { m1: { side: 'home', outcome: 'right' }, m2: { side: 'away', outcome: 'wrong' } },
  ...overrides,
});

/** The nth element, failing the test when it is missing. */
const nth = (elements: HTMLElement[], index: number): HTMLElement => {
  const element = elements[index];
  if (element === undefined) throw new Error(`No element at ${String(index)}`);
  return element;
};

const phoneList = () => screen.getByRole('list', { name: 'Everyone’s picks' });

describe('EveryonesPicks', () => {
  it('pins your row on top', () => {
    render(
      <EveryonesPicks
        caption="Everyone’s picks"
        matches={matches}
        counted={2}
        players={[player(1), player(2, { name: 'Mo', you: true, tied: true })]}
      />,
    );
    const rows = [...phoneList().children];
    expect(rows[0]?.textContent).toContain('Mo (you)');
    const tableRows = screen.getAllByRole('row');
    expect(within(nth(tableRows, 1)).getByRole('rowheader').textContent).toContain('Mo');
    expect(screen.getAllByText('2, tied')).toHaveLength(2);
  });

  it('reads each pick and whether it was right', () => {
    render(
      <EveryonesPicks
        caption="Everyone’s picks"
        matches={matches}
        counted={2}
        players={[player(1, { picks: { m1: { side: 'draw' } } })]}
      />,
    );
    const row = nth(screen.getAllByRole('row'), 1);
    const cells = within(row).getAllByRole('cell');
    expect(cells[0]?.textContent).toBe('DDraw');
    expect(cells[1]?.textContent).toBe('–No pick');
    expect(within(phoneList()).getByText('Draw')).toBeTruthy();
  });

  it('marks right and wrong picks in words', () => {
    render(
      <EveryonesPicks
        caption="Everyone’s picks"
        matches={matches}
        counted={2}
        players={[player(1)]}
      />,
    );
    expect(screen.getByRole('img', { name: 'Arsenal, right' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Man United, wrong' })).toBeTruthy();
  });

  it('shows typed scores and their points in a score league (#469)', () => {
    render(
      <EveryonesPicks
        matches={matches}
        counted={2}
        caption="Everyone’s picks"
        players={[
          player(1, {
            picks: {
              m1: { side: 'home', score: { home: 2, away: 1 }, points: 3 },
              m2: { side: 'draw', score: { home: 0, away: 0 }, points: 0 },
            },
          }),
        ]}
      />,
    );

    const list = within(phoneList());
    expect(list.getByText('2–1')).toBeTruthy();
    expect(list.getByText('+3')).toBeTruthy();
    const grid = within(screen.getByRole('table'));
    expect(grid.getByText('2–1, 3 points')).toBeTruthy();
    expect(grid.getByText('0–0, 0 points')).toBeTruthy();
  });

  it('shows the first players, then all of them on request', () => {
    const players = Array.from({ length: 12 }, (_, i) => player(i + 1));
    render(
      <EveryonesPicks caption="Everyone’s picks" matches={matches} counted={2} players={players} />,
    );
    expect(phoneList().children).toHaveLength(8);
    // Header row plus ten players.
    expect(screen.getAllByRole('row')).toHaveLength(11);

    fireEvent.click(nth(screen.getAllByRole('button', { name: 'Show all 12 players' }), 0));

    expect(phoneList().children).toHaveLength(12);
    expect(screen.getAllByRole('row')).toHaveLength(13);
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });

  it('can name the button for one page of a big league', () => {
    const players = Array.from({ length: 12 }, (_, i) => player(i + 1));
    render(
      <EveryonesPicks
        caption="Everyone’s picks"
        matches={matches}
        counted={2}
        players={players}
        showAllLabel="Show all 12 on this page"
      />,
    );
    expect(screen.getAllByRole('button', { name: 'Show all 12 on this page' })).toHaveLength(2);
  });
});

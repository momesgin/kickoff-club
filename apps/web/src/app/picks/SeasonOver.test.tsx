import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SeasonOver } from './SeasonOver.tsx';

import type { Route } from 'next';

afterEach(cleanup);

describe('SeasonOver', () => {
  it('shows who won, the player’s season and a link to the final table (#411)', () => {
    render(
      <SeasonOver
        view={{
          winner: 'Sara won Local League with 243 points',
          mine: { place: '3rd of 12', points: '229', correct: '229 of 380', exact: null },
        }}
        href={'/leagues/p-1/table' as Route}
      />,
    );

    expect(screen.getByRole('heading', { name: 'The season is over' })).toBeTruthy();
    expect(screen.getByText('Sara won Local League with 243 points')).toBeTruthy();
    expect(screen.getByText('Your place').nextElementSibling?.textContent).toBe('3rd of 12');
    expect(screen.getByText('Right picks').nextElementSibling?.textContent).toBe('229 of 380');
    expect(screen.queryByText('Exact scores')).toBeNull();
    expect(screen.getByRole('link', { name: 'See the final table' }).getAttribute('href')).toBe(
      '/leagues/p-1/table',
    );
  });

  it('shows exact scores in a score league', () => {
    render(
      <SeasonOver
        view={{
          winner: null,
          mine: { place: '3rd of 12', points: '229', correct: '120 of 380', exact: '31' },
        }}
        href={'/leagues/p-1/table' as Route}
      />,
    );

    expect(screen.getByText('Exact scores').nextElementSibling?.textContent).toBe('31');
  });

  it('leaves the stats out for a player with no place on the table', () => {
    render(<SeasonOver view={{ winner: null, mine: null }} href={'/leagues/p-1/table' as Route} />);

    expect(screen.queryByText('Your place')).toBeNull();
    expect(screen.getByRole('link', { name: 'See the final table' })).toBeTruthy();
  });

  it('can link somewhere else, such as the player’s leagues (#446)', () => {
    render(
      <SeasonOver
        view={{ winner: null, mine: null }}
        href="/leagues"
        linkLabel="See your leagues"
      />,
    );

    expect(screen.getByRole('link', { name: 'See your leagues' }).getAttribute('href')).toBe(
      '/leagues',
    );
  });
});

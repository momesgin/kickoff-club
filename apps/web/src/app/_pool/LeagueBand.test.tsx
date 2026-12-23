import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LeagueBand } from './LeagueBand.tsx';

afterEach(cleanup);

const league = {
  poolId: 'sunday',
  poolName: 'Sunday Picks',
  logo: { fallback: 'premier-league' as const },
  admin: false,
};

describe('LeagueBand', () => {
  it('names the league as the page heading, with a way back to Leagues', () => {
    render(<LeagueBand league={league} active="table" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Sunday Picks' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Leagues' }).getAttribute('href')).toBe('/leagues');
  });

  it('shows Table and Picks to players, with the current one marked', () => {
    render(<LeagueBand league={league} active="everyone" />);
    const tabs = screen.getByRole('navigation', { name: 'Sunday Picks' });
    const links = [...tabs.querySelectorAll('a')];
    expect(links.map((link) => link.textContent)).toEqual(['Table', 'Picks']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/leagues/sunday/table',
      '/leagues/sunday/everyone',
    ]);
    expect(links[1]?.getAttribute('aria-current')).toBe('page');
  });

  it('adds Manage for admins, linking straight to Matchweek so the app doesn’t reload', () => {
    render(<LeagueBand league={{ ...league, admin: true }} active="manage" />);
    expect(screen.getByRole('link', { name: 'Manage' }).getAttribute('href')).toBe(
      '/leagues/sunday/manage/matchweek',
    );
  });

  it('shows the badge and the aside next to the name', () => {
    render(
      <LeagueBand league={league} active="table" badge={<span>Live</span>} aside="updated now" />,
    );
    const row = screen.getByRole('heading', { name: 'Sunday Picks' }).parentElement;
    expect(row?.textContent).toBe('Sunday PicksLiveupdated now');
  });
});

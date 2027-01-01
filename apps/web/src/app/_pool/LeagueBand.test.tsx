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

  describe('from 68.75rem (#723)', () => {
    const leagues = [
      { poolId: 'sunday', poolName: 'Sunday Picks' },
      { poolId: 'epl', poolName: 'EPL - 2nd Half' },
    ];

    it('offers a menu of your leagues beside the name', () => {
      render(<LeagueBand league={league} active="table" leagues={leagues} />);
      expect(screen.getByRole('button', { name: 'Your leagues' })).toBeTruthy();
      // Phones and narrower screens still get the way back to Leagues.
      expect(screen.getByRole('link', { name: 'Leagues' }).getAttribute('href')).toBe('/leagues');
    });

    it('gives admins a Manage button at the end of the row, and players none', () => {
      const { unmount } = render(
        <LeagueBand league={league} active="table" leagues={leagues} wideTabs={false} />,
      );
      expect(screen.queryByRole('link', { name: 'Manage' })).toBeNull();
      unmount();

      render(
        <LeagueBand
          league={{ ...league, admin: true }}
          active="table"
          leagues={leagues}
          wideTabs={false}
        />,
      );
      // Invite players is in Manage › Members.
      expect(screen.queryByRole('link', { name: 'Invite' })).toBeNull();
      const manage = screen.getAllByRole('link', { name: 'Manage' });
      expect(manage.map((link) => link.getAttribute('href'))).toContain(
        '/leagues/sunday/manage/matchweek',
      );
    });

    it('says how many play, the pick style and your role under the name', () => {
      render(
        <LeagueBand
          league={league}
          active="table"
          leagues={leagues}
          meta="10 players · Home or Away picks · You are admin"
        />,
      );
      expect(screen.getByText('10 players · Home or Away picks · You are admin')).toBeTruthy();
    });
  });
});

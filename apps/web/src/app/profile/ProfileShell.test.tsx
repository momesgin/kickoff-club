import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { rememberReturnPath } from '../../lib/routes/return-path.ts';
import { ProfileShell } from './ProfileShell.tsx';

import type { CurrentUser } from '../../lib/auth/session.ts';

beforeEach(() => {
  window.sessionStorage.clear();
});
afterEach(cleanup);

const user: CurrentUser = {
  id: 'user-1',
  name: 'Mo',
  email: 'mo@example.com',
  timeZone: 'Europe/London',
  onboarded: true,
};

const renderShell = (topLevel?: boolean) =>
  render(
    <ProfileShell
      user={user}
      inLeague={false}
      title="Delete my account"
      backHref="/profile"
      backLabel="Back to Profile"
      topLevel={topLevel}
    >
      <p>Content</p>
    </ProfileShell>,
  );

describe('ProfileShell', () => {
  // Wide screens have no back header, so a sub-page needs its own way back (the phone header's
  // link is the first, hidden on wide screens).
  it('adds a back link for wide screens on a sub-page', () => {
    renderShell();

    const links = screen.getAllByRole('link', { name: 'Back to Profile' });
    expect(links).toHaveLength(2);
    expect(links[1]?.getAttribute('href')).toBe('/profile');
  });

  it('leaves it out on the Profile page itself', () => {
    renderShell(true);

    expect(screen.getAllByRole('link', { name: 'Back to Profile' })).toHaveLength(1);
  });

  describe('the Profile page’s back link', () => {
    const renderProfile = () =>
      render(
        <ProfileShell
          user={user}
          inLeague
          title="Profile"
          backHref="/picks"
          backLabel="Back"
          topLevel
        >
          <p>Content</p>
        </ProfileShell>,
      );

    it('goes back to the page the player came from', () => {
      rememberReturnPath(window.sessionStorage, '/leagues/abc/table');
      renderProfile();

      expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe(
        '/leagues/abc/table',
      );
    });

    it('goes to its default page in a new tab', () => {
      renderProfile();

      expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/picks');
    });
  });
});

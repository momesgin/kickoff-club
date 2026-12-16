import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ProfileShell } from './ProfileShell.tsx';

import type { CurrentUser } from '../../lib/auth/session.ts';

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
      title="Connected apps"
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
});

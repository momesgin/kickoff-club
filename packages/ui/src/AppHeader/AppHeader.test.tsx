import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mainTabs } from '../shared/nav-fixtures.ts';
import { AppHeader, headerBandClassName } from './AppHeader.tsx';

import type { LinkProps } from '../shared/link.tsx';

const user = { name: 'Mo Mesgin', href: '/profile' };

describe('AppHeader', () => {
  it('is the banner landmark', () => {
    render(<AppHeader />);
    expect(screen.getByRole('banner')).toBeTruthy();
  });

  it('shows the main tabs only when given, with no league button', () => {
    const { rerender } = render(<AppHeader />);
    expect(screen.queryByRole('navigation')).toBeNull();
    rerender(<AppHeader tabs={mainTabs} active="picks" />);
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('links the logo to Your leagues only when given a home', () => {
    const { rerender } = render(<AppHeader />);
    expect(screen.queryByRole('link', { name: 'Kickoff Club, your leagues' })).toBeNull();
    rerender(<AppHeader homeHref="/leagues" />);
    expect(
      screen.getByRole('link', { name: 'Kickoff Club, your leagues' }).getAttribute('href'),
    ).toBe('/leagues');
    rerender(<AppHeader variant="home" homeHref="/leagues" />);
    expect(
      screen.getByRole('link', { name: 'Kickoff Club, your leagues' }).getAttribute('href'),
    ).toBe('/leagues');
  });

  it('marks only the current tab with aria-current', () => {
    render(<AppHeader tabs={mainTabs} active="results" />);
    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.map((link) => link.textContent)).toEqual(['Results']);
  });

  it('marks the avatar link current on the profile page', () => {
    render(<AppHeader tabs={mainTabs} active="profile" user={user} />);
    const profile = screen.getByRole('link', { name: 'Your profile' });
    expect(profile.getAttribute('aria-current')).toBe('page');
    expect(profile.getAttribute('href')).toBe('/profile');
  });

  it('shows the avatar at the regular size, not the small one', () => {
    render(<AppHeader user={user} />);
    const avatar = screen.getByRole('link', { name: 'Your profile' }).firstElementChild;
    expect(avatar?.className).not.toMatch(/\bsm\b|_sm_/);
  });

  it('leaves out the avatar when nobody is signed in', () => {
    render(<AppHeader variant="home" />);
    expect(screen.queryByRole('link', { name: 'Your profile' })).toBeNull();
    expect(screen.getByText('Kickoff Club')).toBeTruthy();
  });

  it('makes the back header title the page heading', () => {
    render(<AppHeader variant="back" title="Profile" backHref="/picks" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Profile' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/picks');
  });

  it('shows a close icon in place of the arrow when asked', () => {
    const { container } = render(
      <AppHeader variant="back" title="Create a league" backHref="/leagues" backIcon="close" />,
    );
    expect(container.querySelector('path')?.getAttribute('d')).toBe('M5 5L15 15M15 5L5 15');
  });

  it('renders links with the given link component', () => {
    function TestLink({ children, ...props }: LinkProps) {
      return (
        <a data-router="yes" {...props}>
          {children}
        </a>
      );
    }
    render(<AppHeader tabs={mainTabs} linkAs={TestLink} user={user} />);
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('data-router')).toBe('yes');
    }
  });

  it('leaves the lime edge to a band that continues the block', () => {
    const { rerender } = render(<AppHeader variant="home" />);
    expect(screen.getByRole('banner').className).not.toMatch(/bandBelow/);
    rerender(<AppHeader variant="home" bandBelow="always" />);
    expect(screen.getByRole('banner').className).toMatch(/bandBelow/);
    expect(screen.getByRole('banner').className).not.toMatch(/bandBelowPhone/);
    rerender(<AppHeader variant="home" bandBelow="phone" />);
    expect(screen.getByRole('banner').className).toMatch(/bandBelowPhone/);
  });
});

describe('headerBandClassName', () => {
  it('ends a band on every width by default, or on phones only', () => {
    expect(headerBandClassName()).toMatch(/band/);
    expect(headerBandClassName()).not.toMatch(/bandPhone/);
    expect(headerBandClassName('phone')).toMatch(/bandPhone/);
  });

  it('can leave out the lime edge', () => {
    expect(headerBandClassName()).not.toMatch(/bandNoEdge/);
    expect(headerBandClassName('always', { edge: false })).toMatch(/bandNoEdge/);
    expect(headerBandClassName('phone', { edge: false })).toMatch(/bandPhone/);
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { adminTabs } from '../shared/nav-fixtures.ts';
import { AppHeader, headerBandClassName } from './AppHeader.tsx';

import type { LinkProps } from '../shared/link.tsx';

const user = { name: 'Mo Mesgin', href: '/profile' };
const logo = { fallback: 'premier-league' as const };

describe('AppHeader', () => {
  it('is the banner landmark', () => {
    render(<AppHeader poolName="Sunday League" poolLogo={logo} />);
    expect(screen.getByRole('banner')).toBeTruthy();
  });

  it('names the pool button and reports whether the switcher is open', () => {
    const onPoolClick = vi.fn();
    const { rerender } = render(
      <AppHeader poolName="Sunday League" poolLogo={logo} onPoolClick={onPoolClick} />,
    );
    const button = screen.getByRole('button', { name: 'Sunday League, switch pool' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(onPoolClick).toHaveBeenCalledOnce();
    rerender(<AppHeader poolName="Sunday League" poolLogo={logo} poolMenuOpen />);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows the pool logo inside the pool button, hidden from screen readers', () => {
    render(<AppHeader poolName="Sunday League" poolLogo={{ src: '/pools/1/logo?v=1' }} />);
    const button = screen.getByRole('button', { name: 'Sunday League, switch pool' });
    const image = button.querySelector('img');
    expect(image?.getAttribute('src')).toBe('/pools/1/logo?v=1');
    expect(image?.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it('links the logo to Your pools only when given a home', () => {
    const { rerender } = render(<AppHeader poolName="Sunday League" poolLogo={logo} />);
    expect(screen.queryByRole('link', { name: 'Kickoff Club, your pools' })).toBeNull();
    rerender(<AppHeader poolName="Sunday League" poolLogo={logo} homeHref="/pools" />);
    expect(
      screen.getByRole('link', { name: 'Kickoff Club, your pools' }).getAttribute('href'),
    ).toBe('/pools');
    rerender(<AppHeader variant="home" homeHref="/pools" />);
    expect(
      screen.getByRole('link', { name: 'Kickoff Club, your pools' }).getAttribute('href'),
    ).toBe('/pools');
  });

  it('marks only the current tab with aria-current', () => {
    render(
      <AppHeader poolName="Sunday League" poolLogo={logo} tabs={adminTabs} active="results" />,
    );
    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.map((link) => link.textContent)).toEqual(['Results']);
  });

  it('marks the avatar link current on the profile page', () => {
    render(
      <AppHeader
        poolName="Sunday League"
        poolLogo={logo}
        tabs={adminTabs}
        active="profile"
        user={user}
      />,
    );
    const profile = screen.getByRole('link', { name: 'Your profile' });
    expect(profile.getAttribute('aria-current')).toBe('page');
    expect(profile.getAttribute('href')).toBe('/profile');
  });

  it('shows the avatar at the regular size, not the small one', () => {
    render(<AppHeader poolName="Sunday League" poolLogo={logo} user={user} />);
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
      <AppHeader variant="back" title="Create a pool" backHref="/pools" backIcon="close" />,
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
    render(
      <AppHeader
        poolName="Sunday League"
        poolLogo={logo}
        tabs={adminTabs}
        linkAs={TestLink}
        user={user}
      />,
    );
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

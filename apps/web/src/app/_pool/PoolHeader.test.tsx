import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { PoolHeader } from './PoolHeader.tsx';

// jsdom has <dialog> but not showModal/close; these only toggle `open`. The real modal behaviour
// is covered by the Sheet stories in Chromium.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(cleanup);

const trophy = { fallback: 'premier-league' as const };
const sunday = { poolId: 'sunday', poolName: 'Sunday Picks', logo: trophy };
const work = { poolId: 'work', poolName: 'Work pool', logo: trophy };

const open = (active: 'results' | 'profile') => {
  render(
    <PoolHeader user={{ name: 'Mo' }} current={sunday} pools={[sunday, work]} active={active} />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Sunday Picks, switch pool' }));
  return within(screen.getByRole('dialog', { name: 'Switch pool' }));
};

describe('PoolHeader', () => {
  it('lists the pools with the current one checked, keeping the tab you are on', () => {
    const sheet = open('results');
    const current = sheet.getByRole('link', { name: 'Sunday Picks' });
    expect(current.getAttribute('aria-current')).toBe('page');
    expect(current.getAttribute('href')).toBe('/pools/sunday/results');
    expect(sheet.getByRole('link', { name: 'Work pool' }).getAttribute('href')).toBe(
      '/pools/work/results',
    );
    expect(sheet.getByRole('link', { name: 'All pools' }).getAttribute('href')).toBe('/pools');
  });

  it('offers to create a pool, before All pools (#305)', () => {
    const sheet = open('results');
    const links = sheet.getAllByRole('link').map((link) => link.textContent);
    expect(links.slice(-2)).toEqual(['Create a pool', 'All pools']);
    expect(sheet.getByRole('link', { name: 'Create a pool' }).getAttribute('href')).toBe(
      '/pools/new',
    );
  });

  it('goes to My picks when switching from the profile', () => {
    const sheet = open('profile');
    expect(sheet.getByRole('link', { name: 'Work pool' }).getAttribute('href')).toBe(
      '/pools/work/picks',
    );
  });

  it('shows each pool’s logo in the header and the switcher', () => {
    const withLogo = {
      ...sunday,
      logo: { fallback: 'plain' as const, src: '/pools/sunday/logo?v=1' },
    };
    render(
      <PoolHeader user={{ name: 'Mo' }} current={withLogo} pools={[withLogo]} active="picks" />,
    );
    const button = screen.getByRole('button', { name: 'Sunday Picks, switch pool' });
    expect(button.querySelector('img')?.getAttribute('src')).toBe('/pools/sunday/logo?v=1');
    fireEvent.click(button);
    const sheet = screen.getByRole('dialog', { name: 'Switch pool' });
    const row = within(sheet).getByRole('link', { name: 'Sunday Picks' });
    expect(row.querySelector('img')?.getAttribute('src')).toBe('/pools/sunday/logo?v=1');
  });

  it('links the logo to Your pools', () => {
    render(<PoolHeader user={{ name: 'Mo' }} current={sunday} pools={[sunday]} active="picks" />);
    expect(
      screen.getByRole('link', { name: 'Kickoff Club, your pools' }).getAttribute('href'),
    ).toBe('/pools');
  });
});

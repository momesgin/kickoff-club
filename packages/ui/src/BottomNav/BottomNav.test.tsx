import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { adminTabs, playerTabs } from '../shared/nav-fixtures.ts';
import { BottomNav } from './BottomNav.tsx';

describe('BottomNav', () => {
  it('is a navigation landmark with one link per tab', () => {
    render(<BottomNav items={playerTabs} active="picks" />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav).toBeTruthy();
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'My picks',
      'Results',
      'Table',
    ]);
  });

  it('marks only the current tab', () => {
    render(<BottomNav items={adminTabs} active="manage" />);
    expect(screen.getByRole('link', { name: 'Manage' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'My picks' }).getAttribute('aria-current')).toBeNull();
  });

  it('marks nothing when the page is not a tab', () => {
    render(<BottomNav items={adminTabs} />);
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('aria-current')).toBeNull();
    }
  });
});

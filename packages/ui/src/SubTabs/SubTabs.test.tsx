import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import motion from '../shared/motion.module.css';
import { SubTabs } from './SubTabs.tsx';

const items = [
  { id: 'matchweek', label: 'Matchweek', href: '/manage' },
  { id: 'members', label: 'Members', href: '/manage/members' },
];

describe('SubTabs', () => {
  it('is a labelled navigation landmark of links, not a tablist', () => {
    render(<SubTabs label="Manage" items={items} active="members" />);
    expect(screen.getByRole('navigation', { name: 'Manage' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('link', { name: 'Members' }).getAttribute('href')).toBe(
      '/manage/members',
    );
  });

  it('marks only the current tab', () => {
    render(<SubTabs label="Manage" items={items} active="members" />);
    expect(screen.getByRole('link', { name: 'Members' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Matchweek' }).getAttribute('aria-current')).toBeNull();
  });

  it('gets the shared motion timing, so the picked box slides (#303)', () => {
    render(<SubTabs label="Manage" items={items} active="members" />);
    expect(screen.getByRole('navigation').classList.contains(motion.settle ?? '')).toBe(true);
  });
});

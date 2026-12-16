import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ManageTabs } from './ManageTabs.tsx';

const segment = vi.hoisted((): { current: string | null } => ({ current: 'members' }));
vi.mock('next/navigation', () => ({ useSelectedLayoutSegment: () => segment.current }));

afterEach(cleanup);

describe('ManageTabs', () => {
  // The tabs stay in the shared layout and read the current page from the URL (#295).
  it('marks the tab of the current page', () => {
    segment.current = 'members';
    render(<ManageTabs poolId="p1" admin />);

    expect(screen.getByRole('link', { name: 'Members' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Matchweek' }).getAttribute('aria-current')).toBeNull();
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe(
      '/leagues/p1/manage/settings',
    );
  });

  it('shows Settings to admins only', () => {
    segment.current = 'matchweek';
    render(<ManageTabs poolId="p1" admin={false} />);

    expect(screen.queryByRole('link', { name: 'Settings' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Matchweek' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('shows Activity to co-admins too', () => {
    segment.current = 'activity';
    render(<ManageTabs poolId="p1" admin={false} />);

    expect(screen.getByRole('link', { name: 'Activity' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });
});

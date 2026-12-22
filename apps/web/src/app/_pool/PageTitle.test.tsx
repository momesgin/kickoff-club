import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PageTitle } from './PageTitle.tsx';

afterEach(cleanup);

describe('PageTitle', () => {
  it('shows the page title as the page heading', () => {
    render(<PageTitle title="My picks" />);
    expect(screen.getByRole('heading', { level: 1, name: 'My picks' })).toBeTruthy();
  });

  it('shows the badge and the aside in the same row', () => {
    render(<PageTitle title="Table" badge={<span>Live</span>} aside="updated 5 min ago" />);
    const row = screen.getByRole('heading', { name: 'Table' }).parentElement;
    expect(row?.textContent).toBe('TableLiveupdated 5 min ago');
  });

  it('keeps the phone layout on wide screens only when asked', () => {
    const { container, rerender } = render(<PageTitle title="My picks" aside="Matchweek 16" />);
    expect(container.firstElementChild?.className).not.toMatch(/sameOnWide/u);
    rerender(<PageTitle title="My picks" aside="Matchweek 16" sameOnWide />);
    expect(container.firstElementChild?.className).toMatch(/sameOnWide/u);
  });

  it('leaves the aside out when there is none', () => {
    const { container } = render(<PageTitle title="Manage" />);
    expect(container.querySelector('p')).toBeNull();
  });

  it('shows a one-line subtitle under the title row', () => {
    render(
      <PageTitle title="Results" subtitle="See how your picks did, matchweek by matchweek." />,
    );
    const row = screen.getByRole('heading', { name: 'Results' }).parentElement;
    expect(row?.nextElementSibling?.textContent).toBe(
      'See how your picks did, matchweek by matchweek.',
    );
  });

  it('puts a second row under the title', () => {
    render(
      <PageTitle title="Results">
        <nav aria-label="Rounds">Matchweek 15</nav>
      </PageTitle>,
    );
    const heading = screen.getByRole('heading', { name: 'Results' });
    const nav = screen.getByRole('navigation', { name: 'Rounds' });
    expect(heading.parentElement?.nextElementSibling).toBe(nav);
  });
});

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LeagueSearch } from './LeagueSearch.tsx';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

afterEach(() => {
  cleanup();
  replace.mockClear();
  vi.useRealTimers();
});

describe('LeagueSearch', () => {
  // On phones search hides behind a button in the page, not in the header (#530).
  it('opens the search in place when the search button is pressed', () => {
    render(<LeagueSearch open={false} query="" show="all" />);
    const button = screen.getByRole('link', { name: 'Search leagues' });
    expect(button.getAttribute('href')).toBe('/leagues?search=1');

    fireEvent.click(button);

    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search leagues' }));
    expect(screen.queryByRole('link', { name: 'Search leagues' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Close search' }).getAttribute('href')).toBe(
      '/leagues',
    );
  });

  it('keeps the cursor in the field when the first results arrive, and empties it after', () => {
    const { rerender } = render(<LeagueSearch open={false} query="" show="all" />);
    const field = screen.getByRole<HTMLInputElement>('searchbox');
    field.focus();
    fireEvent.change(field, { target: { value: 'sun' } });

    rerender(<LeagueSearch open query="sun" show="all" />);
    expect(document.activeElement).toBe(field);
    expect(screen.getByRole('searchbox')).toBe(field);

    rerender(<LeagueSearch open={false} query="" show="all" />);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', '');
  });

  it('filters by All, Private and Public (#530)', () => {
    render(<LeagueSearch open query="" show="all" />);
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([
      'all',
      'private',
      'public',
    ]);
    expect(screen.getByRole('radio', { name: 'All' })).toHaveProperty('checked', true);
  });

  it('starts on what the page was loaded with', () => {
    render(<LeagueSearch open query="sun" show="public" />);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'sun');
    expect(screen.getByRole('radio', { name: 'Public' })).toHaveProperty('checked', true);
  });

  it('follows the typing once it pauses, and a filter at once', () => {
    vi.useFakeTimers();
    render(<LeagueSearch open query="" show="all" />);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'su' } });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sun' } });
    expect(replace).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(replace).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenLastCalledWith('/leagues?q=sun&show=all', { scroll: false });

    fireEvent.click(screen.getByRole('radio', { name: 'Public' }));
    expect(replace).toHaveBeenLastCalledWith('/leagues?q=sun&show=public', { scroll: false });
  });
});

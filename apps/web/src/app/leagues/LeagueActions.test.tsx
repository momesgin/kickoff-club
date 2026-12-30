import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LeagueActions } from './LeagueActions.tsx';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
vi.mock('./actions.ts', () => ({ openInviteAction: vi.fn() }));

afterEach(() => {
  cleanup();
  replace.mockClear();
});

const actions = (props: { joinOpen?: boolean; searching?: boolean; query?: string } = {}) => (
  <LeagueActions
    joinOpen={props.joinOpen ?? false}
    searching={props.searching ?? false}
    query={props.query ?? ''}
    show="all"
  >
    <h1>Your leagues</h1>
  </LeagueActions>
);

const button = (name: string) => screen.getByRole('link', { name });
const expanded = (name: string) => button(name).getAttribute('aria-expanded');

const JOIN = 'Join with a link or code';
const FIND = 'Find a league';

describe('LeagueActions', () => {
  it('shows Create, Join and Find, with nothing open', () => {
    render(actions());
    expect(button('Create a league').getAttribute('href')).toBe('/leagues/new');
    expect(button(JOIN).getAttribute('href')).toBe('/leagues?join=1');
    expect(button(FIND).getAttribute('href')).toBe('/leagues?search=1');
    expect(expanded(JOIN)).toBe('false');
    expect(expanded(FIND)).toBe('false');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('opens the invite field on the same page, and closes it when Join is pressed again', () => {
    render(actions());
    fireEvent.click(button(JOIN));
    expect(document.activeElement).toBe(screen.getByLabelText('Invite link or code'));
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
    expect(expanded(JOIN)).toBe('true');

    fireEvent.click(button(JOIN));
    expect(screen.queryByLabelText('Invite link or code')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('opens the search on the same page, and goes back to every league when it closes', () => {
    render(actions());
    fireEvent.click(button(FIND));
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search leagues' }));
    expect(replace).toHaveBeenLastCalledWith('/leagues?search=1', { scroll: false });

    fireEvent.click(button(FIND));
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(replace).toHaveBeenLastCalledWith('/leagues', { scroll: false });
  });

  it('opens one at a time, and Join ends a search', () => {
    render(actions({ searching: true, query: 'sun' }));
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'sun');

    fireEvent.click(button(JOIN));
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByLabelText('Invite link or code')).toBeTruthy();
    expect(replace).toHaveBeenLastCalledWith('/leagues', { scroll: false });
  });

  it('keeps the field and the cursor when the results arrive', () => {
    const { rerender } = render(actions());
    fireEvent.click(button(FIND));
    const field = screen.getByRole('searchbox');
    rerender(actions({ searching: true, query: 'su' }));
    expect(screen.getByRole('searchbox')).toBe(field);
    expect(document.activeElement).toBe(field);
  });

  it('closes the search when the page stops showing one', () => {
    const { rerender } = render(actions({ searching: true, query: 'sun' }));
    rerender(actions());
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(expanded(FIND)).toBe('false');
  });

  it('starts with Join open when the page is opened that way', () => {
    render(actions({ joinOpen: true }));
    expect(document.activeElement).toBe(screen.getByLabelText('Invite link or code'));
  });
});

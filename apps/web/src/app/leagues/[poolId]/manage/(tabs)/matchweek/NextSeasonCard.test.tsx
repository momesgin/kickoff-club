import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NextSeasonCard } from './NextSeasonCard.tsx';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NextSeasonCard', () => {
  it('says what carries over and what starts fresh', () => {
    render(
      <NextSeasonCard poolName="Local League" seasonName="2027/28" players={12} action={vi.fn()} />,
    );

    expect(screen.getByRole('heading', { name: 'Start 2027/28' })).toBeTruthy();
    expect(
      screen.getByText('The new fixtures are out. Start a new season for Local League.'),
    ).toBeTruthy();
    expect(screen.getByText('12 players, in the same roles')).toBeTruthy();
    expect(screen.getByText('Invite link (a new one)')).toBeTruthy();
    expect(screen.getByText('This season stays as a finished league.')).toBeTruthy();
    expect(
      screen.getByText('Score picks: 3 for the exact score, 1 for the right result'),
    ).toBeTruthy();
  });

  it('says a home or away league moves to score picks', () => {
    render(
      <NextSeasonCard
        poolName="Friends"
        seasonName="2027/28"
        players={8}
        fromHomeAway
        action={vi.fn()}
      />,
    );
    expect(
      screen.getByText(
        'The new season uses score picks: 3 for the exact score, 1 for the right result.',
      ),
    ).toBeTruthy();
  });

  it('counts one player as one', () => {
    render(
      <NextSeasonCard poolName="Local League" seasonName="2027/28" players={1} action={vi.fn()} />,
    );
    expect(screen.getByText('1 player, in the same roles')).toBeTruthy();
  });

  it('shows the error the server sends back', async () => {
    const action = vi
      .fn()
      .mockResolvedValue({ error: 'Only the admin can start the next season.' });
    render(
      <NextSeasonCard poolName="Local League" seasonName="2027/28" players={12} action={action} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start 2027/28' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Only the admin can start the next season.',
    );
    expect(action).toHaveBeenCalledOnce();
  });
});

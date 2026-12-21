import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PublicResults } from './PublicResults.tsx';

const action = vi.hoisted(() => vi.fn());
vi.mock('./actions.ts', () => ({ joinPublicLeagueAction: action }));

afterEach(() => {
  cleanup();
  action.mockReset();
});

const results = [
  { poolId: 'p1', name: 'Sunday League', meta: 'Premier League · 18 players' },
  { poolId: 'p2', name: 'Sunnyside FC', meta: 'Premier League · 7 players' },
];

describe('PublicResults', () => {
  it('shows each public league with a badge and a Join button, and no link (#530)', () => {
    render(<PublicResults results={results} />);
    expect(screen.getAllByText('Public')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Join Sunday League' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('joins the league pressed, and says why when it can’t', async () => {
    action.mockResolvedValue({ status: 'closed' });
    render(<PublicResults results={results} />);

    fireEvent.click(screen.getByRole('button', { name: 'Join Sunnyside FC' }));

    expect(action).toHaveBeenCalledWith('p2');
    await waitFor(() => {
      expect(screen.getByText(/season is over/u)).toBeTruthy();
    });
  });
});

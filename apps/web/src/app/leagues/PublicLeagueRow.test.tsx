import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PublicLeagueRow } from './PublicLeagueRow.tsx';

const action = vi.hoisted(() => vi.fn());
vi.mock('./actions.ts', () => ({ joinPublicLeagueAction: action }));

afterEach(() => {
  cleanup();
  action.mockReset();
});

const league = { poolId: 'p2', name: 'Sunnyside FC', meta: '7 players' };

describe('PublicLeagueRow', () => {
  it('shows the league with a badge and a Join button, and no link (#530)', () => {
    render(<PublicLeagueRow league={league} />);
    expect(screen.getByText('Public')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join Sunnyside FC' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('joins the league, and says why when it can’t', async () => {
    action.mockResolvedValue({ status: 'closed' });
    render(<PublicLeagueRow league={league} />);

    fireEvent.click(screen.getByRole('button', { name: 'Join Sunnyside FC' }));

    expect(action).toHaveBeenCalledWith('p2');
    await waitFor(() => {
      expect(screen.getByText(/season is over/u)).toBeTruthy();
    });
  });
});

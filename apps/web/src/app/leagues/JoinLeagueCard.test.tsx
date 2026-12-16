import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { JoinLeagueCard } from './JoinLeagueCard.tsx';

afterEach(cleanup);

const card = (action = vi.fn().mockResolvedValue(null)) => (
  <JoinLeagueCard
    name="EPL"
    competitionName="Premier League"
    seasonName="2026/27"
    logo={{ fallback: 'premier-league' }}
    playerName="Mo"
    action={action}
  />
);

describe('JoinLeagueCard', () => {
  it('says who sees what before joining, and that the league can’t be left', () => {
    render(card());

    expect(screen.getByRole('heading', { name: 'EPL' })).toBeTruthy();
    expect(screen.getByText('Premier League 2026/27 · run by Kickoff Club')).toBeTruthy();
    expect(
      screen.getByText(/Other players see your name, “Mo”, and your picks after kickoff/u),
    ).toBeTruthy();
    expect(screen.getByText('You can’t leave EPL until the season ends.')).toBeTruthy();
  });

  it('joins with one tap, and shows the error the server sends back', async () => {
    const action = vi.fn().mockResolvedValue({ error: 'This league isn’t open to join.' });
    render(card(action));

    fireEvent.click(screen.getByRole('button', { name: 'Join EPL' }));

    expect((await screen.findByRole('alert')).textContent).toBe('This league isn’t open to join.');
    expect(action).toHaveBeenCalledOnce();
  });
});

import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import JoinPage from './page.tsx';

const invite = {
  poolName: 'Sunday Crew',
  adminName: 'Dana',
  seasonName: '2026/27',
  pickStyle: 'home_away',
  pointsPerCorrectPick: 1,
  roundLabel: 'Matchweek',
  startsFromRound: 20,
  prizeNote: null,
};
const { loadJoinState } = vi.hoisted(() => ({ loadJoinState: vi.fn() }));

vi.mock('@kickoff/db', () => ({ findPoolInvite: vi.fn() }));
vi.mock('../../../lib/auth/server.ts', () => ({
  getCurrentUser: () => Promise.resolve({ id: 'u', name: 'Alex', onboarded: true }),
  isGoogleEnabled: () => false,
}));
vi.mock('../../../lib/db.ts', () => ({ database: () => ({ db: {} }) }));
vi.mock('../../../lib/pools/join.ts', () => ({ loadJoinState }));
vi.mock('../../../lib/pools/pool-logo.ts', () => ({ poolLogo: () => ({}) }));
vi.mock('../../_landing/Landing.tsx', () => ({ Landing: () => null }));
vi.mock('./actions.ts', () => ({ askToJoinAction: vi.fn() }));

const open = async (state: object) => {
  loadJoinState.mockResolvedValue(state);
  render(
    await JoinPage({ params: Promise.resolve({ code: 'abc' }), searchParams: Promise.resolve({}) }),
  );
  return within(screen.getByRole('main'));
};

afterEach(cleanup);

describe('The page an invite link opens', () => {
  it('keeps the league and the button together, so wide screens can show one card (#707)', async () => {
    const card = await open({ kind: 'open', invite });
    expect(card.getByRole('heading', { name: 'Sunday Crew' })).toBeTruthy();
    expect(card.getByRole('button', { name: 'Ask to join' })).toBeTruthy();
    expect(card.getByText('You’re in once Dana approves.')).toBeTruthy();
  });

  it('lets a friend with the link join at once (#713)', async () => {
    const card = await open({ kind: 'link', invite });
    expect(card.getByRole('button', { name: 'Join league' })).toBeTruthy();
    expect(card.getAllByText('You’re in as soon as you join.')).not.toHaveLength(0);
  });

  it('says why there is nothing to wait for when the player joins right away', async () => {
    const card = await open({ kind: 'invited', invite });
    expect(card.getByRole('button', { name: 'Join league' })).toBeTruthy();
    expect(card.queryByText(/approves/)).toBeNull();
    expect(card.getAllByText(/You were invited by email/)).not.toHaveLength(0);
  });

  it('has the way back in the same card while the admin decides', async () => {
    const card = await open({ kind: 'pending', invite });
    expect(card.getByRole('heading', { name: 'Waiting for Dana to approve' })).toBeTruthy();
    expect(card.getByRole('link', { name: 'Back to your leagues' })).toBeTruthy();
    expect(card.queryByRole('button')).toBeNull();
  });

  it('has the main tabs for wide screens, also when the link doesn’t work', async () => {
    await open({ kind: 'gone' });
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(screen.getByText('This invite link doesn’t work')).toBeTruthy();
  });
});

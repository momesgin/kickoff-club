import { decodePick, roundAt, QUICKNET } from '@kickoff/core';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PicksForm } from './PicksForm.tsx';

import type { PicksFormProps } from './PicksForm.tsx';
import type * as Core from '@kickoff/core';

const actions = vi.hoisted(() => ({
  submitSealedPicks: vi.fn(),
  dismissSealedNotice: vi.fn(() => Promise.resolve()),
}));
vi.mock('./actions.ts', () => actions);

// jsdom's Uint8Array isn't Node's, which trips tlock-js's crypto here (real browsers are fine, and
// the core and submit tests seal for real). Record what would be sealed, and to which round.
vi.mock('@kickoff/core', async (original) => ({
  ...(await original<typeof Core>()),
  createTlockTimelock: () => ({
    seal: (round: number, plaintext: Uint8Array) =>
      Promise.resolve(`sealed:${String(round)}:${btoa(String.fromCharCode(...plaintext))}`),
    open: () => Promise.reject(new Error('not used')),
  }),
}));

/** Unpacks the stand-in ciphertext above. */
const unseal = (ciphertext: string) => {
  const [, round = '', body = ''] = ciphertext.split(':');
  return {
    round: Number(round),
    pick: decodePick(Uint8Array.from(atob(body), (c) => c.charCodeAt(0))),
  };
};

const membershipId = '0b9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a10';
const roundId = '1c9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a11';
const chelseaEverton = '7c2e4f90-1a3b-4d5e-8f60-9a1b2c3d4e5f';
const arsenalWolves = '8d3f5a01-2b4c-4e6f-9071-ab2c3d4e5f60';
const burnleyFulham = '9e4a6b12-3c5d-4f70-a182-bc3d4e5f6071';
const deadline = '2026-12-13T12:30:00.000Z';

const props = (overrides: Partial<PicksFormProps> = {}): PicksFormProps => ({
  membershipId,
  roundId,
  title: 'Matchweek 15',
  deadlineLabel: 'Locks in 1d 16h',
  deadline,
  locked: false,
  format: 'home-away',
  groups: [
    {
      label: 'Sat 13 Dec · 12:30',
      matches: [
        {
          id: chelseaEverton,
          home: { name: 'Chelsea', colour: '#034694' },
          away: { name: 'Everton', colour: '#FFFFFF' },
          pickable: true,
          status: 'scheduled',
        },
      ],
    },
    {
      label: 'Sat 13 Dec · 15:00',
      matches: [
        {
          id: arsenalWolves,
          home: { name: 'Arsenal', colour: '#DB0007' },
          away: { name: 'Wolves', colour: '#FDB913' },
          pickable: true,
          status: 'scheduled',
        },
        {
          id: burnleyFulham,
          home: { name: 'Burnley', colour: '#6C1D45' },
          away: { name: 'Fulham', colour: '#FFFFFF' },
          pickable: false,
          status: 'postponed',
        },
      ],
    },
  ],
  sealedMatchIds: [],
  revealed: {},
  showSealedNotice: true,
  ...overrides,
});

describe('PicksForm', () => {
  beforeEach(() => {
    window.localStorage.clear();
    actions.submitSealedPicks.mockReset();
  });
  afterEach(cleanup);

  it('shows the matchweek, its kickoff times, and counts only matches that can be picked', () => {
    render(<PicksForm {...props()} />);

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Matchweek 15');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Sat 13 Dec · 12:30',
      'Sat 13 Dec · 15:00',
    ]);
    expect(screen.getByText('0 of 2 picked')).toBeDefined();
    expect(screen.getByText(/New date to be confirmed/)).toBeDefined();
  });

  it('keeps picks on this device', () => {
    render(<PicksForm {...props()} />);

    fireEvent.click(screen.getByLabelText('Everton'));

    expect(
      JSON.parse(window.localStorage.getItem(`kickoff:picks:${membershipId}:${roundId}`) ?? '{}'),
    ).toEqual({
      [chelseaEverton]: 'away',
    });
    expect(screen.getByText('1 of 2 picked')).toBeDefined();
  });

  it('seals every pick to the deadline’s round before sending it', async () => {
    actions.submitSealedPicks.mockResolvedValue({ status: 'saved', saved: 2 });
    render(<PicksForm {...props()} />);

    fireEvent.click(screen.getByLabelText('Everton'));
    fireEvent.click(screen.getByLabelText('Arsenal'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit picks' }));

    await waitFor(() => {
      expect(screen.getByText(/Saved and sealed/)).toBeDefined();
    });
    const [sent] = actions.submitSealedPicks.mock.calls[0] as [
      { picks: { matchId: string; ciphertext: string }[] },
    ];
    expect(sent.picks.map((p) => p.matchId)).toEqual([chelseaEverton, arsenalWolves]);
    expect(sent.picks.map((p) => unseal(p.ciphertext))).toEqual([
      {
        round: roundAt(QUICKNET, new Date(deadline)),
        pick: { membershipId, matchId: chelseaEverton, side: 'away' },
      },
      {
        round: roundAt(QUICKNET, new Date(deadline)),
        pick: { membershipId, matchId: arsenalWolves, side: 'home' },
      },
    ]);
  });

  it('says when the deadline passed before the picks arrived', async () => {
    actions.submitSealedPicks.mockResolvedValue({ status: 'locked' });
    render(<PicksForm {...props({ sealedMatchIds: [chelseaEverton] })} />);

    fireEvent.click(screen.getByLabelText('Arsenal'));
    fireEvent.click(screen.getByRole('button', { name: 'Update picks' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/deadline has passed/);
    });
  });

  it('keeps Update picks off until a pick changes, and again once it is saved', async () => {
    actions.submitSealedPicks.mockResolvedValue({ status: 'saved', saved: 2 });
    const saved = JSON.stringify({ [chelseaEverton]: 'home', [arsenalWolves]: 'home' });
    window.localStorage.setItem(`kickoff:picks:${membershipId}:${roundId}`, saved);
    window.localStorage.setItem(`kickoff:sent:${membershipId}:${roundId}`, saved);
    render(<PicksForm {...props({ sealedMatchIds: [chelseaEverton, arsenalWolves] })} />);

    const update = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Update picks' });
    expect(update().disabled).toBe(true);

    fireEvent.click(screen.getByLabelText('Wolves'));
    expect(update().disabled).toBe(false);

    // Choosing the saved pick again means nothing changed.
    fireEvent.click(screen.getByLabelText('Arsenal'));
    expect(update().disabled).toBe(true);

    fireEvent.click(screen.getByLabelText('Wolves'));
    fireEvent.click(update());
    await waitFor(() => {
      expect(update().disabled).toBe(true);
    });
    expect(
      JSON.parse(window.localStorage.getItem(`kickoff:sent:${membershipId}:${roundId}`) ?? '{}'),
    ).toEqual({ [chelseaEverton]: 'home', [arsenalWolves]: 'away' });
  });

  it('offers to update picks saved before this device kept a sent copy', () => {
    window.localStorage.setItem(
      `kickoff:picks:${membershipId}:${roundId}`,
      JSON.stringify({ [chelseaEverton]: 'home', [arsenalWolves]: 'home' }),
    );
    render(<PicksForm {...props({ sealedMatchIds: [chelseaEverton, arsenalWolves] })} />);

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Update picks' }).disabled).toBe(
      false,
    );
  });

  it('counts a pick sealed on another device', () => {
    render(<PicksForm {...props({ sealedMatchIds: [chelseaEverton] })} />);

    expect(screen.getByText('1 of 2 picked')).toBeDefined();
    expect(screen.getByText(/Picked on another device/)).toBeDefined();
  });

  it('locks every match after the deadline', () => {
    render(<PicksForm {...props({ locked: true, deadlineLabel: 'Locked at 12:30 Sat' })} />);

    expect(screen.queryByRole('button', { name: /picks/ })).toBeNull();
    expect(screen.getAllByText('Locked. No pick.')).toHaveLength(2);
  });

  it('hides the sealed-picks notice for good when closed', () => {
    render(<PicksForm {...props()} />);

    fireEvent.click(screen.getByRole('button', { name: /dismiss|close/i }));

    expect(screen.queryByText(/encrypted on this device/)).toBeNull();
    expect(actions.dismissSealedNotice).toHaveBeenCalled();
  });
});

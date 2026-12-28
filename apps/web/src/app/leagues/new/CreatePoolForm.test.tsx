import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { createPoolAction } from './actions.ts';
import { CreatePoolForm } from './CreatePoolForm.tsx';

import type { SeasonChoice } from './CreatePoolForm.tsx';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('./actions.ts', () => ({ createPoolAction: vi.fn() }));

// jsdom has <dialog> but not showModal/close; these only toggle `open`. The real modal behaviour
// is covered by the Sheet stories in Chromium.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(() => {
  cleanup();
  push.mockClear();
  vi.mocked(createPoolAction).mockReset();
});

const closeLink = () => screen.getByRole('link', { name: 'Close, back to Your leagues' });
const leaveSheet = () =>
  screen.queryByRole('dialog', { name: 'Leave without creating the league?' });

const seasons: SeasonChoice[] = [
  {
    seasonId: 'pl-2026',
    competitionName: 'Premier League',
    competitionSlug: 'premier-league',
    roundLabel: 'Matchweek',
    detail: '2026/27 · 20 teams · 380 matches',
    start: {
      seasonStarted: true,
      rounds: [
        { number: 18, locksAt: 'Tue 29 Dec, 12:30', takesPoints: true },
        { number: 19, locksAt: 'Sat 2 Jan, 12:30', takesPoints: true },
        { number: 24, locksAt: 'Sat 6 Feb, 12:30', takesPoints: true },
      ],
      next: 18,
    },
  },
];

describe('CreatePoolForm', () => {
  it('says more leagues are coming soon, as a card that cannot be picked', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    expect(screen.getByText('More leagues')).toBeTruthy();
    expect(screen.getByText('Coming soon')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(seasons.length);
  });

  // An example shows what a good entry looks like; the label stays above it (#163).
  it('shows an example in each name and prize field', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    fireEvent.click(screen.getByRole('radio', { name: /Premier League/u }));
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));

    const field = screen.getByLabelText('League name');
    expect(field.getAttribute('placeholder')).toBe('Sunday League');
    expect(screen.getByLabelText('Short description (optional)').getAttribute('placeholder')).toBe(
      'Friends from the Sunday game',
    );
    expect(screen.getByLabelText('Prize note (optional)').getAttribute('placeholder')).toBe(
      'Winner buys the first round',
    );
  });

  it('says every league uses score picks, with no choice of points (#470)', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));
    fireEvent.change(screen.getByLabelText('League name'), { target: { value: 'Sunday' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));

    expect(
      screen.getByText('Score picks: 3 for the exact score, 1 for the right result.'),
    ).toBeTruthy();
    expect(screen.queryByText('What players pick')).toBeNull();
    expect(screen.queryByLabelText('Points per correct pick')).toBeNull();
  });

  it('asks who can join before the rules, private unless Public is picked (#527)', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));
    fireEvent.change(screen.getByLabelText('League name'), { target: { value: 'Sunday' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next: who can join' }));

    expect(screen.getByRole('heading', { name: 'Who can join?' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Private/u })).toHaveProperty('checked', true);
    expect(screen.queryByText(/People you don’t know/u)).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: /Public/u }));
    expect(screen.getByText(/People you don’t know will see the league’s name/u)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next: rules' })).toBeTruthy();
  });

  it('offers the Premier League trophy as the league image, with an upload', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));

    expect(screen.getByRole('group', { name: 'League image' })).toBeTruthy();
    expect(screen.getByText('Premier League trophy (default)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Upload an image' })).toBeTruthy();
  });

  it('leaves straight away when nothing was entered', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    fireEvent.click(closeLink());

    expect(leaveSheet()).toBeNull();
  });

  it('asks before leaving once something was entered', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));
    fireEvent.change(screen.getByLabelText('League name'), { target: { value: 'Test2' } });
    fireEvent.click(closeLink());

    expect(leaveSheet()).toBeTruthy();
    expect(push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(leaveSheet()).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>('League name').value).toBe('Test2');

    fireEvent.click(closeLink());
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(push).toHaveBeenCalledWith('/leagues');
  });

  describe('when it starts (#661)', () => {
    const toRules = (choices = seasons) => {
      render(<CreatePoolForm seasons={choices} userName="Mo" />);
      fireEvent.click(screen.getByRole('button', { name: /Next/u }));
      fireEvent.change(screen.getByLabelText('League name'), { target: { value: 'Sunday' } });
      fireEvent.click(screen.getByRole('button', { name: /Next/u }));
      fireEvent.click(screen.getByRole('button', { name: /Next/u }));
    };
    const withStart = (start: Partial<SeasonChoice['start']>) =>
      seasons.map((season) => ({ ...season, start: { ...season.start, ...start } }));
    const create = async () => {
      vi.mocked(createPoolAction).mockResolvedValue({ status: 'round-locked' });
      fireEvent.click(screen.getByRole('button', { name: 'Create league' }));
      expect(await screen.findByText(/have just locked/u)).toBeTruthy();
      return vi.mocked(createPoolAction).mock.calls[0]?.[0];
    };

    it('starts from the next open matchweek, and says where old points go', async () => {
      toRules();
      expect(screen.getByRole('radio', { name: /From a matchweek/u })).toHaveProperty(
        'checked',
        true,
      );
      expect(screen.getByRole('button', { name: /Matchweek 18/u })).toBeTruthy();
      expect(screen.getByText(/until Matchweek 18 locks/u)).toBeTruthy();
      expect(await create()).toMatchObject({ startFrom: 18 });
    });

    it('starts from a later matchweek picked in the list', async () => {
      toRules();
      fireEvent.click(screen.getByRole('button', { name: /Matchweek 18/u }));
      fireEvent.click(screen.getByRole('button', { name: /Matchweek 24/u }));
      expect(screen.getByText(/until Matchweek 24 locks/u)).toBeTruthy();
      expect(await create()).toMatchObject({ startFrom: 24 });
    });

    it('says a whole season under way takes no old points', async () => {
      toRules();
      fireEvent.click(screen.getByRole('radio', { name: /Whole season/u }));
      expect(screen.getByText(/You can’t add points from outside the app/u)).toBeTruthy();
      expect(screen.queryByText(/points so far in Manage/u)).toBeNull();
      expect(await create()).toMatchObject({ startFrom: 'season' });
    });

    it('starts with the whole season before it is under way', () => {
      toRules(withStart({ seasonStarted: false }));
      expect(screen.getByRole('radio', { name: /Whole season/u })).toHaveProperty('checked', true);
      expect(screen.queryByText(/You can’t add points/u)).toBeNull();
    });

    it('offers only the whole season once no matchweek is open', () => {
      toRules(withStart({ rounds: [], next: undefined }));
      expect(screen.getByRole('radio', { name: /Whole season/u })).toHaveProperty('checked', true);
      expect(screen.queryByRole('radio', { name: /From a matchweek/u })).toBeNull();
    });
  });
});

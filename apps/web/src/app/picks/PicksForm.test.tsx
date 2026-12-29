import { decodePick, roundAt, QUICKNET } from '@kickoff/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PicksForm } from './PicksForm.tsx';
import { SAVE_DELAY_MS } from './use-auto-save.ts';

import type { PicksFormProps } from './PicksForm.tsx';
import type * as Core from '@kickoff/core';

const actions = vi.hoisted(() => ({ submitSealedPicks: vi.fn(), clearSealedPicks: vi.fn() }));
vi.mock('./actions.ts', () => actions);
const sealing = vi.hoisted(() => ({ fails: false }));

// jsdom's Uint8Array isn't Node's, which trips tlock-js's crypto here (real browsers are fine, and
// the core and submit tests seal for real). Record what would be sealed, and to which round.
vi.mock('@kickoff/core', async (original) => ({
  ...(await original<typeof Core>()),
  createTlockTimelock: () => ({
    seal: (round: number, plaintext: Uint8Array) =>
      sealing.fails
        ? Promise.reject(new Error(`can’t seal ${String.fromCharCode(...plaintext)}`))
        : Promise.resolve(`sealed:${String(round)}:${btoa(String.fromCharCode(...plaintext))}`),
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

const userId = '2a9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a12';
const membershipId = '0b9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a10';
const roundId = '1c9a3c1e-5f0d-4c62-9a7e-2f1d8e6b4a11';
const chelseaEverton = '7c2e4f90-1a3b-4d5e-8f60-9a1b2c3d4e5f';
const arsenalWolves = '8d3f5a01-2b4c-4e6f-9071-ab2c3d4e5f60';
const burnleyFulham = '9e4a6b12-3c5d-4f70-a182-bc3d4e5f6071';
const deadline = '2026-12-13T12:30:00.000Z';

const props = (overrides: Partial<PicksFormProps> = {}): PicksFormProps => ({
  userId,
  membershipId,
  roundId,
  title: 'Matchweek 15',
  locksAt: 'Sat 13 Dec, 12:30',
  renderedAt: '2026-12-12T10:00:00.000Z',
  deadline,
  locked: false,
  tapLeagueNames: ['Local League'],
  scoreLeagueNames: [],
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
  heldTapMatchIds: [],
  heldScoreMatchIds: [],
  revealed: {},
  ...overrides,
});

const picksKey = `kickoff:picks:${userId}:${roundId}`;
const sentKey = `kickoff:sent:${userId}:${roundId}`;
const stored = (key: string): unknown => JSON.parse(window.localStorage.getItem(key) ?? '{}');

/** Moves the clock on and lets the save that it starts finish. */
const wait = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
  });
};

const savedResult = (heldMatchIds: string[]) => ({
  status: 'saved',
  saved: heldMatchIds.length,
  heldTapMatchIds: heldMatchIds,
  heldScoreMatchIds: [],
});

const sentPicks = (call: number) =>
  (
    actions.submitSealedPicks.mock.calls[call] as [
      { picks: { matchId: string; part: string; ciphertext: string }[] },
    ]
  )[0].picks;

/** The first tap on an empty row gives 0 : 0 (#481). */
const start = (home: string, away: string) => {
  fireEvent.click(
    screen.getByRole('button', { name: new RegExp(`^Pick a score:\\s*${home}\\s*${away}`) }),
  );
};
/** 1 : 0, which a home/away league reads as Home (#483). */
const pickHome = (home: string, away: string) => {
  start(home, away);
  fireEvent.click(screen.getByRole('button', { name: `${home} goals, increase` }));
};
/** 0 : 1, which a home/away league reads as Away. */
const pickAway = (home: string, away: string) => {
  start(home, away);
  fireEvent.click(screen.getByRole('button', { name: `${away} goals, increase` }));
};

describe('PicksForm', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T10:00:00.000Z'));
    window.localStorage.clear();
    actions.submitSealedPicks.mockReset();
    actions.clearSealedPicks.mockReset();
    sealing.fails = false;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows the matchweek, its kickoff times, and counts only matches that can be picked', () => {
    render(<PicksForm {...props()} />);

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Matchweek 15');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Sat 13 Dec · 12:30',
      'Sat 13 Dec · 15:00',
    ]);
    expect(screen.getByText('0 of 2 saved')).toBeDefined();
    // The tracker sits at the top, above the first kickoff time.
    expect(
      screen
        .getByRole('heading', { level: 2 })
        .compareDocumentPosition(screen.getAllByRole('heading', { level: 3 })[0] as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText(/New date to be confirmed/)).toBeDefined();
    expect(screen.getAllByRole('button', { name: /^Pick a score:/ })).toHaveLength(2);
    expect(screen.queryAllByRole('radio')).toEqual([]);
  });

  it('keeps picks on this device', () => {
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');

    expect(stored(picksKey)).toEqual({
      [chelseaEverton]: { tap: 'away', score: { home: 0, away: 1 } },
    });
    // Kept here, but not saved until the server has it.
    expect(screen.getByText('0 of 2 saved')).toBeDefined();
  });

  it('saves a pick a moment after the tap, sealed to the deadline’s round', async () => {
    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton]));
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    expect(screen.getByText('Saving…')).toBeDefined();
    await wait(SAVE_DELAY_MS - 1);
    expect(actions.submitSealedPicks).not.toHaveBeenCalled();
    await wait(1);

    expect(sentPicks(0).map((p) => unseal(p.ciphertext))).toEqual([
      {
        round: roundAt(QUICKNET, new Date(deadline)),
        pick: { userId, matchId: chelseaEverton, part: 'tap', tap: 'away' },
      },
    ]);
    // The server checks which part each sealed pick is.
    expect(sentPicks(0)).toEqual([expect.objectContaining({ part: 'tap' })]);
    expect(screen.getByText('Saved')).toBeDefined();
    expect(stored(sentKey)).toEqual({ [chelseaEverton]: { tap: 'away' } });
  });

  it('sends quick taps as one save, and says when every match is saved', async () => {
    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton, arsenalWolves]));
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    await wait(SAVE_DELAY_MS / 2);
    pickHome('Arsenal', 'Wolves');
    await wait(SAVE_DELAY_MS);

    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(1);
    expect(sentPicks(0).map((p) => p.matchId)).toEqual([chelseaEverton, arsenalWolves]);
    expect(screen.getByRole('status').textContent).toBe('All 2 saved');
  });

  it('sends only the pick that changed', async () => {
    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton, arsenalWolves]));
    const saved = JSON.stringify({ [chelseaEverton]: 'home', [arsenalWolves]: 'home' });
    window.localStorage.setItem(picksKey, saved);
    window.localStorage.setItem(sentKey, saved);
    render(<PicksForm {...props({ heldTapMatchIds: [chelseaEverton, arsenalWolves] })} />);

    await wait(SAVE_DELAY_MS);
    expect(actions.submitSealedPicks).not.toHaveBeenCalled();

    pickAway('Arsenal', 'Wolves');
    expect(screen.getByText('Saving your change…')).toBeDefined();
    await wait(SAVE_DELAY_MS);

    expect(sentPicks(0).map((p) => p.matchId)).toEqual([arsenalWolves]);
    expect(stored(sentKey)).toEqual({
      [chelseaEverton]: { tap: 'home' },
      [arsenalWolves]: { tap: 'away' },
    });
  });

  it('saves picks that weren’t saved last time when the page opens', async () => {
    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton]));
    window.localStorage.setItem(picksKey, JSON.stringify({ [chelseaEverton]: 'home' }));
    render(<PicksForm {...props()} />);

    await wait(SAVE_DELAY_MS);

    expect(sentPicks(0).map((p) => p.matchId)).toEqual([chelseaEverton]);
  });

  it('saves at once when the player leaves the page', async () => {
    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton]));
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    fireEvent(window, new Event('pagehide'));
    await wait(0);

    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(1);
  });

  it('tries a failed save again, then asks the player to try again', async () => {
    actions.submitSealedPicks.mockRejectedValue(new Error('offline'));
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    await wait(SAVE_DELAY_MS);
    expect(screen.getByText('Not saved yet. Trying again.')).toBeDefined();
    expect(screen.getByText('1 pick not saved yet')).toBeDefined();

    await wait(2000);
    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(2);
    await wait(4000);
    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(3);
    expect(screen.getByRole('alert').querySelector('p')?.textContent).toBe(
      'Your last pick isn’t saved, but it’s kept on this device. Check your connection. If it’s fine, the problem is on our side, so try again in a minute.',
    );
    expect(screen.getByText('Not saved yet.')).toBeDefined();

    // No more tries on its own.
    await wait(60_000);
    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(3);

    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton]));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await wait(0);
    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(4);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Saved')).toBeDefined();
  });

  it('says when this device couldn’t lock the picks, and sends nothing (#635)', async () => {
    const logs = (['debug', 'error', 'info', 'log', 'warn'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    sealing.fails = true;
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    pickHome('Arsenal', 'Wolves');
    // The same tries and waits as when sending fails.
    await wait(SAVE_DELAY_MS);
    expect(screen.getByText('2 picks not saved yet')).toBeDefined();
    await wait(2000);
    await wait(3999);
    expect(screen.queryByRole('alert')).toBeNull();
    await wait(1);

    expect(screen.getByRole('alert').querySelector('p')?.textContent).toBe(
      'Your last 2 picks aren’t saved, but they’re kept on this device. This device couldn’t lock them. Update your browser, or make them again on another device before the deadline.',
    );
    expect(actions.submitSealedPicks).not.toHaveBeenCalled();
    for (const log of logs) {
      expect(log).not.toHaveBeenCalled();
      log.mockRestore();
    }

    sealing.fails = false;
    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton, arsenalWolves]));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await wait(0);
    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('gives the reason for the last try when the tries failed differently (#635)', async () => {
    actions.submitSealedPicks.mockRejectedValue(new Error('offline'));
    sealing.fails = true;
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    await wait(SAVE_DELAY_MS);
    await wait(2000);
    sealing.fails = false;
    await wait(4000);

    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toMatch(/Check your connection/);
    expect(screen.getByRole('alert').textContent).not.toMatch(/couldn’t lock/);
  });

  it('waits a minute when there were too many saves in a row', async () => {
    actions.submitSealedPicks.mockResolvedValueOnce({ status: 'rate-limited' });
    actions.submitSealedPicks.mockResolvedValueOnce(savedResult([chelseaEverton]));
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    await wait(SAVE_DELAY_MS);
    expect(screen.getByText('Saving…')).toBeDefined();
    await wait(59_000);
    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(1);
    await wait(1000);

    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Saved')).toBeDefined();
  });

  it('says when the deadline passed before a pick was saved', async () => {
    actions.submitSealedPicks.mockResolvedValue({ status: 'locked' });
    render(<PicksForm {...props({ heldTapMatchIds: [chelseaEverton] })} />);

    pickHome('Arsenal', 'Wolves');
    await wait(SAVE_DELAY_MS);

    expect(screen.getByText(/The deadline passed before 1 pick was saved/).textContent).toBe(
      'The deadline passed before 1 pick was saved, so it doesn’t count. Your other pick is in.',
    );
    expect(screen.getByText('Locked. Not saved in time.')).toBeDefined();
    expect(screen.getByText('Locked. Your pick is sealed until kickoff.')).toBeDefined();
  });

  it('doesn’t send a pick once the deadline has passed', async () => {
    render(<PicksForm {...props()} />);

    vi.setSystemTime(new Date(deadline));
    pickAway('Chelsea', 'Everton');
    await wait(SAVE_DELAY_MS);

    expect(actions.submitSealedPicks).not.toHaveBeenCalled();
    expect(screen.getByText('Locked. Not saved in time.')).toBeDefined();
  });

  it('stops when the player was signed out', async () => {
    actions.submitSealedPicks.mockResolvedValue({ status: 'signed-out' });
    render(<PicksForm {...props()} />);

    pickAway('Chelsea', 'Everton');
    await wait(SAVE_DELAY_MS);
    await wait(60_000);

    expect(actions.submitSealedPicks).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toMatch(/You were signed out/);
  });

  it('counts a pick sealed on another device', () => {
    render(<PicksForm {...props({ heldTapMatchIds: [chelseaEverton] })} />);

    expect(screen.getByText('1 of 2 saved')).toBeDefined();
    expect(screen.getByText('Picked on another device')).toBeDefined();
  });

  it('keeps a pick from another device until a new score is started (#619)', async () => {
    actions.submitSealedPicks.mockResolvedValue(savedResult([chelseaEverton]));
    render(<PicksForm {...props({ heldTapMatchIds: [chelseaEverton] })} />);

    fireEvent.click(screen.getByRole('button', { name: /^Chelsea v Everton Picked on another/ }));
    await wait(SAVE_DELAY_MS);
    expect(actions.submitSealedPicks).not.toHaveBeenCalled();
    expect(screen.getByText('Tap to pick. Your saved pick counts until then.')).toBeDefined();

    start('Chelsea', 'Everton');
    await wait(SAVE_DELAY_MS);
    expect(sentPicks(0).map((pick) => pick.matchId)).toEqual([chelseaEverton]);
  });

  it('locks every match after the deadline, and sends nothing', async () => {
    window.localStorage.setItem(picksKey, JSON.stringify({ [chelseaEverton]: 'home' }));
    render(<PicksForm {...props({ locked: true })} />);
    await wait(SAVE_DELAY_MS);

    expect(actions.submitSealedPicks).not.toHaveBeenCalled();
    expect(screen.getByText('Locked. Not saved in time.')).toBeDefined();
    expect(screen.getByText('Locked. No pick.')).toBeDefined();
  });
  it('shows how long until picks lock above the tracker (#575)', () => {
    render(<PicksForm {...props()} />);

    const card = screen.getByRole('region', { name: 'Matchweek 15 deadline' });
    expect(card.textContent).toBe('Picks lock Sat 13 Dec, 12:301d 2h 30m 00s left');
    // The tracker's line only says how saving is going.
    expect(screen.getByText('No picks saved yet')).toBeDefined();
  });

  it('drops the deadline card once picks lock (#575)', () => {
    render(<PicksForm {...props({ locked: true })} />);

    expect(screen.queryByRole('region', { name: 'Matchweek 15 deadline' })).toBeNull();
    expect(screen.getByText('Locked at the deadline')).toBeDefined();
  });

  it('leaves the leagues the picks count in to the scoring rules (#489)', () => {
    render(<PicksForm {...props()} />);
    expect(screen.queryByText(/Your picks count in/)).toBeNull();
  });

  describe('score picks (#468)', () => {
    const scoreOnly = { tapLeagueNames: [], scoreLeagueNames: ['EPL'] };
    const both = { tapLeagueNames: ['Local League'], scoreLeagueNames: ['EPL'] };
    const typeGoals = (team: string, goals: string) => {
      fireEvent.change(screen.getByRole('textbox', { name: `${team} goals` }), {
        target: { value: goals },
      });
    };
    const scoreResult = (taps: string[], scores: string[]) => ({
      status: 'saved',
      saved: taps.length + scores.length,
      heldTapMatchIds: taps,
      heldScoreMatchIds: scores,
    });

    it('shows the capsules and no circles to a player in score leagues only (#481)', () => {
      render(<PicksForm {...props(scoreOnly)} />);

      expect(screen.queryAllByRole('radio')).toEqual([]);
      expect(screen.queryAllByRole('textbox')).toEqual([]);
      expect(screen.getAllByRole('button', { name: /^Pick a score:/ })).toHaveLength(2);
      expect(screen.queryByText(/reads Home or Away/)).toBeNull();
    });

    it('starts a score at 0 : 0 and saves it once both sides are filled in', async () => {
      actions.submitSealedPicks.mockResolvedValue(scoreResult([], [chelseaEverton]));
      render(<PicksForm {...props(scoreOnly)} />);

      fireEvent.click(screen.getByRole('button', { name: /^Pick a score:\s*Chelsea\s*Everton/ }));
      expect(stored(picksKey)).toEqual({ [chelseaEverton]: { score: { home: 0, away: 0 } } });
      typeGoals('Chelsea', '2');
      typeGoals('Everton', '');
      expect(screen.getByText('Type both numbers to save your score.')).toBeDefined();
      await wait(SAVE_DELAY_MS);
      expect(actions.submitSealedPicks).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Everton goals, increase' }));
      await wait(SAVE_DELAY_MS);

      expect(sentPicks(0).map((p) => [p.part, unseal(p.ciphertext).pick])).toEqual([
        ['score', { userId, matchId: chelseaEverton, part: 'score', score: { home: 2, away: 1 } }],
      ]);
      expect(stored(sentKey)).toEqual({ [chelseaEverton]: { score: { home: 2, away: 1 } } });
      expect(screen.getByText('1 of 2 saved')).toBeDefined();
    });

    it('sets the tap from every score, a draw being Away, and saves both (#483)', async () => {
      actions.submitSealedPicks.mockResolvedValue(scoreResult([chelseaEverton], [chelseaEverton]));
      render(<PicksForm {...props(both)} />);

      start('Chelsea', 'Everton');
      expect(stored(picksKey)).toEqual({
        [chelseaEverton]: { tap: 'away', score: { home: 0, away: 0 } },
      });
      expect(screen.queryByText(/^Local League:/)).toBeNull();
      await wait(SAVE_DELAY_MS);
      expect(
        sentPicks(0)
          .map((p) => p.part)
          .sort(),
      ).toEqual(['score', 'tap']);

      fireEvent.click(screen.getByRole('button', { name: 'Chelsea goals, increase' }));
      expect(stored(picksKey)).toEqual({
        [chelseaEverton]: { tap: 'home', score: { home: 1, away: 0 } },
      });
      expect(screen.queryByText(/^Local League:/)).toBeNull();
    });

    it('keeps a tap saved earlier without a score', () => {
      const saved = JSON.stringify({ [chelseaEverton]: 'home' });
      window.localStorage.setItem(picksKey, saved);
      window.localStorage.setItem(sentKey, saved);
      render(<PicksForm {...props({ ...both, heldTapMatchIds: [chelseaEverton] })} />);

      expect(screen.queryByText(/^Local League:/)).toBeNull();
      expect(
        screen.getByRole('button', { name: /^Pick a score:\s*Chelsea\s*Everton/ }),
      ).toBeDefined();
    });

    it('tells a player in a home/away league that the score gives the pick, and counts once', () => {
      render(
        <PicksForm
          {...props({
            ...both,
            heldTapMatchIds: [arsenalWolves],
            heldScoreMatchIds: [arsenalWolves],
          })}
        />,
      );

      expect(
        screen.getByText(
          'Local League reads Home or Away from your score. Home is the team on the left, and a draw counts as Away.',
        ),
      ).toBeDefined();
      expect(screen.getByText('1 of 2 saved')).toBeDefined();
    });

    it('takes a saved pick back with Clear, on this device and on the server (#484)', async () => {
      // With reduced motion the card closes at once, so the pick goes on the press (#532).
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));
      actions.clearSealedPicks.mockResolvedValue(scoreResult([], []));
      const saved = JSON.stringify({ [chelseaEverton]: { score: { home: 2, away: 1 } } });
      window.localStorage.setItem(picksKey, saved);
      window.localStorage.setItem(sentKey, saved);
      render(<PicksForm {...props({ ...scoreOnly, heldScoreMatchIds: [chelseaEverton] })} />);

      fireEvent.click(screen.getByRole('button', { name: 'Clear pick: Chelsea v Everton' }));
      expect(stored(picksKey)).toEqual({});
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: /^Pick a score:\s*Chelsea\s*Everton/ }),
      );
      await wait(SAVE_DELAY_MS);

      expect(actions.clearSealedPicks).toHaveBeenCalledWith({
        membershipId,
        roundId,
        matchIds: [chelseaEverton],
      });
      expect(actions.submitSealedPicks).not.toHaveBeenCalled();
      expect(stored(sentKey)).toEqual({});
      expect(screen.getByText('0 of 2 saved')).toBeDefined();
    });

    it('takes back a pick that was never saved without asking the server', async () => {
      render(<PicksForm {...props(scoreOnly)} />);

      start('Chelsea', 'Everton');
      fireEvent.click(screen.getByRole('button', { name: 'Clear pick: Chelsea v Everton' }));
      await wait(SAVE_DELAY_MS);

      expect(actions.clearSealedPicks).not.toHaveBeenCalled();
      expect(actions.submitSealedPicks).not.toHaveBeenCalled();
    });

    describe('when clearing a pick fails (#638)', () => {
      const clearButton = (match: string) =>
        screen.getByRole('button', { name: `Clear pick: ${match}` });
      const alertText = () => screen.getByRole('alert').querySelector('p')?.textContent;
      /** My picks with these matches picked and saved, on this device and on the server. */
      const renderSaved = (matchIds: string[]) => {
        // With reduced motion the card closes at once, so the pick goes on the press (#532).
        vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));
        const saved = JSON.stringify(
          Object.fromEntries(matchIds.map((id) => [id, { score: { home: 2, away: 1 } }])),
        );
        window.localStorage.setItem(picksKey, saved);
        window.localStorage.setItem(sentKey, saved);
        render(<PicksForm {...props({ ...scoreOnly, heldScoreMatchIds: matchIds })} />);
      };
      const waitForEveryTry = async () => {
        await wait(SAVE_DELAY_MS);
        await wait(2000);
        await wait(4000);
      };

      it('says the pick isn’t cleared and may still count', async () => {
        const logs = (['debug', 'error', 'info', 'log', 'warn'] as const).map((method) =>
          vi.spyOn(console, method).mockImplementation(() => undefined),
        );
        actions.clearSealedPicks.mockRejectedValue(new Error('offline'));
        renderSaved([chelseaEverton]);

        fireEvent.click(clearButton('Chelsea v Everton'));
        await wait(SAVE_DELAY_MS);
        expect(screen.getByText('1 pick not cleared yet')).toBeDefined();
        expect(screen.getByText('Not cleared yet. Trying again.')).toBeDefined();

        // The same tries and waits as when saving a pick fails.
        await wait(2000);
        await wait(3999);
        expect(actions.clearSealedPicks).toHaveBeenCalledTimes(2);
        await wait(1);
        expect(actions.clearSealedPicks).toHaveBeenCalledTimes(3);
        expect(alertText()).toBe(
          'Your last pick isn’t cleared yet, so the saved one may still count. Check your connection. If it’s fine, the problem is on our side, so try again in a minute.',
        );
        expect(screen.getByText('1 pick not cleared')).toBeDefined();
        expect(screen.getByText('Not cleared yet.')).toBeDefined();
        expect(screen.queryByText(/not saved/i)).toBeNull();
        for (const log of logs) {
          expect(log).not.toHaveBeenCalled();
          log.mockRestore();
        }

        actions.clearSealedPicks.mockResolvedValue(scoreResult([], []));
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        await wait(0);
        expect(actions.clearSealedPicks).toHaveBeenCalledTimes(4);
        expect(screen.queryByRole('alert')).toBeNull();
        expect(stored(sentKey)).toEqual({});
      });

      it('counts several cleared picks', async () => {
        actions.clearSealedPicks.mockRejectedValue(new Error('offline'));
        renderSaved([chelseaEverton, arsenalWolves]);

        fireEvent.click(clearButton('Chelsea v Everton'));
        fireEvent.click(clearButton('Arsenal v Wolves'));
        await waitForEveryTry();

        expect(alertText()).toBe(
          'Your last 2 picks aren’t cleared yet, so the saved ones may still count. Check your connection. If it’s fine, the problem is on our side, so try again in a minute.',
        );
        expect(screen.getByText('2 picks not cleared')).toBeDefined();
        expect(screen.getAllByText('Not cleared yet.')).toHaveLength(2);
      });

      it('keeps a cleared pick and an unsaved pick apart', async () => {
        actions.clearSealedPicks.mockRejectedValue(new Error('offline'));
        renderSaved([chelseaEverton]);

        fireEvent.click(clearButton('Chelsea v Everton'));
        start('Arsenal', 'Wolves');
        await waitForEveryTry();

        expect(actions.submitSealedPicks).not.toHaveBeenCalled();
        expect(alertText()).toBe(
          'Your last pick isn’t saved, but it’s kept on this device. Another pick isn’t cleared yet, so the saved one may still count. Check your connection. If it’s fine, the problem is on our side, so try again in a minute.',
        );
        expect(screen.getByText('1 pick not saved, 1 not cleared')).toBeDefined();
        expect(screen.getByText('Not cleared yet.')).toBeDefined();
        expect(screen.getByText('Not saved yet.')).toBeDefined();
      });

      it('says so when the player was signed out', async () => {
        actions.clearSealedPicks.mockResolvedValue({ status: 'signed-out' });
        renderSaved([chelseaEverton]);

        fireEvent.click(clearButton('Chelsea v Everton'));
        await wait(SAVE_DELAY_MS);
        expect(screen.getByRole('alert').textContent).toBe(
          'You were signed out. Sign in again and your pick will be cleared. Until then, the saved one may still count.',
        );
        expect(screen.getByText('1 pick not cleared')).toBeDefined();

        // A pick made after that waits too.
        start('Arsenal', 'Wolves');
        expect(screen.getByRole('alert').textContent).toBe(
          'You were signed out. Sign in again and your picks will save. They’re kept on this device. The pick you cleared may still count until then.',
        );
      });

      it('says so when the server won’t take the clear', async () => {
        actions.clearSealedPicks.mockResolvedValue({ status: 'invalid', reason: 'No.' });
        renderSaved([chelseaEverton]);

        fireEvent.click(clearButton('Chelsea v Everton'));
        await wait(SAVE_DELAY_MS);
        expect(screen.getByRole('alert').textContent).toBe(
          'Your pick couldn’t be cleared, so the saved one may still count. Reload the page and try again.',
        );
      });
    });

    it('shows revealed taps and scores after the deadline', () => {
      render(
        <PicksForm
          {...props({
            ...both,
            locked: true,
            heldTapMatchIds: [chelseaEverton],
            heldScoreMatchIds: [chelseaEverton],
            revealed: { [chelseaEverton]: { tap: 'home', score: { home: 2, away: 2 } } },
          })}
        />,
      );

      expect(screen.getByText('Chelsea goals: 2')).toBeDefined();
      expect(screen.queryAllByRole('radio')).toEqual([]);
    });
  });
});

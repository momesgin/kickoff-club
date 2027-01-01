import { describe, expect, it, vi } from 'vitest';

import { sameMatch, withLiveScores } from './live-overlay.ts';

import type { LiveScore, LiveScoresSource } from './live-scores.ts';
import type { FixturesProvider, ProviderMatch } from './provider.ts';

const NOW = new Date('2026-12-27T20:30:00Z');

const match = (overrides: Partial<ProviderMatch> = {}): ProviderMatch => ({
  externalId: 'palace-arsenal',
  round: 18,
  kickoffAt: new Date('2026-12-27T19:00:00Z'),
  status: 'live',
  homeTeamExternalId: '354',
  awayTeamExternalId: '57',
  homeTeamCode: 'CRY',
  awayTeamCode: 'ARS',
  homeTeamName: 'Crystal Palace FC',
  awayTeamName: 'Arsenal FC',
  score: { home: 0, away: 0 },
  clock: { minute: 66, addedMinutes: null, paused: false },
  ...overrides,
});

const live = (overrides: Partial<LiveScore> = {}): LiveScore => ({
  kickoffAt: new Date('2026-12-27T19:00:00Z'),
  homeTeamName: 'Crystal Palace',
  awayTeamName: 'Arsenal',
  score: { home: 0, away: 1 },
  ...overrides,
});

const providerOf = (matches: ProviderMatch[]): FixturesProvider => ({
  currentSeason: vi.fn(),
  matchesBetween: vi.fn(() => Promise.resolve(matches)),
});

const sourceOf = (liveScores: LiveScore[] | Error, finishedScores: LiveScore[] | Error = []) => {
  const answer = (scores: LiveScore[] | Error) =>
    scores instanceof Error ? Promise.reject(scores) : Promise.resolve(scores);
  const live = vi.fn(() => answer(liveScores));
  const finished = vi.fn(() => answer(finishedScores));
  const source: LiveScoresSource = { live, finished };
  return { source, live, finished };
};

const notStarted = (overrides: Partial<ProviderMatch> = {}) =>
  match({ status: 'scheduled', score: null, clock: null, ...overrides });

const run = (
  matches: ProviderMatch[],
  { source }: { source: LiveScoresSource },
  onError = vi.fn(),
) =>
  withLiveScores(providerOf(matches), source, { now: () => NOW, onError }).matchesBetween(
    'PL',
    '2026-12-27',
    '2026-12-27',
  );

describe('withLiveScores', () => {
  it('takes a live match’s score from the source, with no clock', async () => {
    const [result] = await run([match()], sourceOf([live()]));

    expect(result).toEqual(match({ score: { home: 0, away: 1 }, clock: null, ended: false }));
  });

  it('turns a match live when the source says so before the provider (#737)', async () => {
    const [result] = await run([notStarted()], sourceOf([live()]));

    expect(result).toMatchObject({ status: 'live', score: { home: 0, away: 1 }, clock: null });
  });

  it('turns a match live without a score when the source sends none', async () => {
    const [result] = await run([notStarted()], sourceOf([live({ score: null })]));

    expect(result).toMatchObject({ status: 'live', score: null });
  });

  it('leaves a late kickoff alone, and doesn’t ask whether it has finished', async () => {
    const late = notStarted({ kickoffAt: new Date('2026-12-27T20:00:00Z') });
    const source = sourceOf([]);

    await expect(run([late], source)).resolves.toEqual([late]);
    expect(source.finished).not.toHaveBeenCalled();
  });

  it('marks a match over, but not finished, before the provider does (#743)', async () => {
    const [result] = await run(
      [notStarted()],
      sourceOf([], [live({ score: { home: 1, away: 1 } })]),
    );

    expect(result).toMatchObject({ status: 'live', ended: true, score: { home: 1, away: 1 } });
  });

  it('asks for the day the match kicked off, and uses the source’s final score', async () => {
    const source = sourceOf([], [live({ score: { home: 1, away: 1 } })]);

    const [result] = await run([match()], source);

    expect(result).toEqual(match({ ended: true, score: { home: 1, away: 1 }, clock: null }));
    expect(source.finished).toHaveBeenCalledWith('PL', '2026-12-27');
  });

  it('doesn’t end a match the source gives no final score for', async () => {
    const [result] = await run([match()], sourceOf([], [live({ score: null })]));

    expect(result).toEqual(match({ behind: true }));
  });

  describe('with a match already over in our data', () => {
    const over = match({ ended: true, score: { home: 1, away: 1 }, clock: null });
    const other = match({
      externalId: 'other',
      kickoffAt: new Date('2026-12-27T19:30:00Z'),
      homeTeamName: 'Everton FC',
      awayTeamName: 'Fulham FC',
    });
    const runSaved = (matches: ProviderMatch[], source: LiveScoresSource) =>
      withLiveScores(providerOf(matches), source, {
        saved: () => Promise.resolve([over, { ...other, ended: false }]),
        now: () => NOW,
      }).matchesBetween('PL', '2026-12-27', '2026-12-27');

    it('asks the source nothing more about it', async () => {
      const source = sourceOf([]);

      await expect(runSaved([match()], source.source)).resolves.toEqual([match()]);
      expect(source.live).not.toHaveBeenCalled();
    });

    it('still asks for the others, and takes full time back if it is on again', async () => {
      const source = sourceOf([live()]);

      const result = await runSaved([match(), other], source.source);

      expect(result).toEqual([
        match({ ended: false, score: { home: 0, away: 1 }, clock: null }),
        { ...other, behind: true },
      ]);
      expect(source.finished).not.toHaveBeenCalled();
    });
  });

  it('asks for finished matches only when a live match is missing', async () => {
    const source = sourceOf([live()]);

    await run([match()], source);

    expect(source.finished).not.toHaveBeenCalled();
  });

  it('asks nothing when no match is being played', async () => {
    const source = sourceOf([live()]);
    const finished = match({ status: 'finished', score: { home: 1, away: 1 } });
    const later = match({
      externalId: 'later',
      status: 'scheduled',
      kickoffAt: new Date('2026-12-27T21:30:00Z'),
    });

    await expect(run([finished, later], source)).resolves.toEqual([finished, later]);
    expect(source.live).not.toHaveBeenCalled();
  });

  it('never changes a match the provider has finished', async () => {
    const finished = match({ status: 'finished', score: { home: 1, away: 1 }, clock: null });
    const playing = match({
      externalId: 'other',
      kickoffAt: new Date('2026-12-27T19:30:00Z'),
      homeTeamName: 'Everton FC',
      awayTeamName: 'Fulham FC',
    });

    const result = await run(
      [finished, playing],
      sourceOf([live({ score: { home: 9, away: 9 } })]),
    );

    expect(result[0]).toEqual(finished);
  });

  it('uses the provider’s score and clock when the source fails', async () => {
    const onError = vi.fn();

    await expect(run([match()], sourceOf(new Error('503')), onError)).resolves.toEqual([
      match({ behind: true }),
    ]);
    expect(onError).toHaveBeenCalledOnce();
  });

  it('keeps the live scores it has when only the finished list fails', async () => {
    const other = match({
      externalId: 'other',
      kickoffAt: new Date('2026-12-27T19:30:00Z'),
      homeTeamName: 'Everton FC',
      awayTeamName: 'Fulham FC',
    });

    const result = await run([match(), other], sourceOf([live()], new Error('400')));

    expect(result.map((m) => m.score)).toEqual([{ home: 0, away: 1 }, other.score]);
  });

  it('never gives a match the score of another that the provider has finished (#743)', async () => {
    const done = match({ status: 'finished', score: { home: 0, away: 1 }, clock: null });
    const spurs = match({
      externalId: 'spurs',
      homeTeamName: 'Tottenham Hotspur FC',
      awayTeamName: 'Leeds United FC',
    });

    const result = await run([done, spurs], sourceOf([], [live()]));

    expect(result).toEqual([done, { ...spurs, behind: true }]);
  });

  it('uses the provider’s score for a match the source doesn’t have', async () => {
    await expect(run([match()], sourceOf([]))).resolves.toEqual([match({ behind: true })]);
  });
});

describe('withLiveScores when the provider fails', () => {
  const failing = (): FixturesProvider => ({
    currentSeason: vi.fn(),
    matchesBetween: vi.fn(() => Promise.reject(new Error('403'))),
  });
  const between = (provider: FixturesProvider) =>
    provider.matchesBetween('PL', '2026-12-27', '2026-12-27');

  it('puts the source’s live matches on our saved ones (#737)', async () => {
    const saved = vi.fn(() => Promise.resolve([notStarted({ homeTeamName: 'Crystal Palace' })]));
    const onProviderError = vi.fn();
    const provider = withLiveScores(failing(), sourceOf([live()]).source, {
      saved,
      onProviderError,
      now: () => NOW,
    });

    await expect(between(provider)).resolves.toMatchObject([
      { status: 'live', score: { home: 0, away: 1 } },
    ]);
    expect(saved).toHaveBeenCalledWith('PL', '2026-12-27', '2026-12-27');
    expect(onProviderError).toHaveBeenCalledOnce();
  });

  it('fails without saved matches', async () => {
    const provider = withLiveScores(failing(), sourceOf([live()]).source, { now: () => NOW });

    await expect(between(provider)).rejects.toThrow('403');
  });
});

describe('sameMatch', () => {
  const three = [
    live(),
    live({
      homeTeamName: 'Manchester City',
      awayTeamName: 'Brighton & Hove Albion',
      score: { home: 2, away: 0 },
    }),
    live({
      homeTeamName: 'Manchester United',
      awayTeamName: 'AFC Bournemouth',
      score: { home: 0, away: 3 },
    }),
  ];

  it('finds a match by kickoff time and team names, whatever the suffixes', () => {
    const united = match({ homeTeamName: 'Manchester United FC', awayTeamName: 'Bournemouth' });
    const city = match({
      homeTeamName: 'Manchester City FC',
      awayTeamName: 'Brighton & Hove Albion FC',
    });

    expect(sameMatch(united, three, [united, city])?.score).toEqual({ home: 0, away: 3 });
    expect(sameMatch(city, three, [united, city])?.score).toEqual({ home: 2, away: 0 });
  });

  it('never matches another kickoff time', () => {
    expect(
      sameMatch(match({ kickoffAt: new Date('2026-12-27T19:30:00Z') }), [live()]),
    ).toBeUndefined();
  });

  it('matches by time alone when only one match of each kicks off then', () => {
    const spurs = match({ homeTeamName: 'Tottenham Hotspur FC' });

    expect(sameMatch(spurs, [live({ homeTeamName: 'Spurs' })])).toBeDefined();
  });

  it('needs only one of the two names to be the same (#743)', () => {
    const wolves = match({ homeTeamName: 'Wolverhampton Wanderers FC' });
    const other = match({ externalId: 'other', homeTeamName: 'Everton FC' });
    const wolvesLive = live({ homeTeamName: 'Wolves', score: { home: 2, away: 2 } });

    expect(sameMatch(wolves, [...three.slice(1), wolvesLive], [wolves, other])).toBe(wolvesLive);
  });

  it('doesn’t guess between several matches at the same time', () => {
    const spurs = match({ homeTeamName: 'Tottenham Hotspur FC', awayTeamName: 'Leeds United FC' });
    const other = match({ externalId: 'other', homeTeamName: 'Everton FC' });

    expect(sameMatch(spurs, three, [spurs, other])).toBeUndefined();
  });
});

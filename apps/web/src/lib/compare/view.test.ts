// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { finishedRounds, headToHead, pickDuels } from './view.ts';

import type { ResultMatch, RoundSummary } from '../results/view.ts';
import type { RevealedPick } from './view.ts';
import type { Comparison } from '@kickoff/db';

const shared = (roundNumber: number, you: number, them: number): Comparison['rounds'][number] => ({
  roundId: `r${String(roundNumber)}`,
  roundNumber,
  you: { points: you, correct: you, exact: 1 },
  them: { points: them, correct: them, exact: 0 },
});

const summary = (number: number, state: RoundSummary['state']): RoundSummary => ({
  id: `r${String(number)}`,
  number,
  state,
  deadline: new Date('2026-12-26T12:30:00Z'),
});

describe('finishedRounds', () => {
  it('waits until a round is finished before it counts', () => {
    const rounds = [shared(1, 5, 3), shared(2, 0, 0)];

    expect(finishedRounds(rounds, [summary(1, 'final'), summary(2, 'live')])).toEqual([rounds[0]]);
  });
});

describe('headToHead', () => {
  it('counts rounds won and drawn on points, and adds up both players’ numbers', () => {
    expect(headToHead([shared(1, 5, 3), shared(2, 4, 4), shared(3, 2, 6)], 'score')).toEqual({
      won: { you: 1, them: 1 },
      drawn: 1,
      stats: [
        { label: 'Points', you: 11, them: 13 },
        { label: 'Right picks', you: 11, them: 13 },
        { label: 'Exact scores', you: 3, them: 0 },
      ],
    });
  });

  it('has no exact scores in a home or away league', () => {
    expect(headToHead([], 'home_away').stats.map((stat) => stat.label)).toEqual([
      'Points',
      'Right picks',
    ]);
  });
});

const team = (shortName: string) => ({ shortName, mainColour: '#e30613', backupColour: '#ffffff' });

const match = (id: string, over: Partial<ResultMatch> = {}): ResultMatch => ({
  id,
  kickoffAt: new Date('2026-12-26T15:00:00Z'),
  status: 'finished',
  home: team('Arsenal'),
  away: team('Chelsea'),
  result: { homeScore: 2, awayScore: 1 },
  ...over,
});

const scorePick = (membershipId: string, matchId: string, home: number, away: number) => ({
  membershipId,
  matchId,
  side: home > away ? ('home' as const) : home < away ? ('away' as const) : ('draw' as const),
  score: { home, away },
});

const duels = (
  matches: readonly ResultMatch[],
  picks: readonly RevealedPick[],
  pickStyle: 'score' | 'home_away' = 'score',
) =>
  pickDuels({
    round: summary(17, 'final'),
    matches,
    picks,
    pickStyle,
    pointsPerCorrectPick: 2,
    you: 'you',
    them: 'ali',
    timeZone: 'Europe/London',
  });

describe('pickDuels', () => {
  it('has only the matches picked differently, with what each pick earned', () => {
    const view = duels(
      [match('same'), match('differs'), match('nobody')],
      [
        scorePick('you', 'same', 1, 0),
        scorePick('ali', 'same', 1, 0),
        scorePick('you', 'differs', 2, 1),
        scorePick('ali', 'differs', 1, 0),
      ],
    );

    expect(view).toMatchObject([
      {
        id: 'differs',
        centre: '2 – 1',
        yours: { text: '2 – 1', points: { kind: 'exact', points: 3 } },
        theirs: { text: '1 – 0', points: { kind: 'result', points: 1 } },
      },
    ]);
    expect(view[0]).not.toHaveProperty('note');
  });

  it('counts a missing pick as a difference', () => {
    expect(duels([match('m')], [scorePick('ali', 'm', 0, 0)])).toMatchObject([
      { yours: { text: null }, theirs: { text: '0 – 0', points: { kind: 'wrong', points: 0 } } },
    ]);
  });

  it('gives no points before full time', () => {
    const picks = [scorePick('you', 'm', 2, 1), scorePick('ali', 'm', 0, 0)];
    const live = duels([match('m', { status: 'live' })], picks);
    const later = duels([match('m', { status: 'scheduled', result: null })], picks);

    expect(live).toMatchObject([{ centre: '2 – 1', note: { text: 'Live', live: true } }]);
    expect(live[0]?.yours).toEqual({ text: '2 – 1' });
    expect(later).toMatchObject([{ centre: '15:00', note: { text: 'Sat 26 Dec' } }]);
  });

  it('compares sides in a home or away league, where a draw is Away', () => {
    const picks = [
      { membershipId: 'you', matchId: 'm', side: 'home', score: null },
      { membershipId: 'ali', matchId: 'm', side: 'away', score: null },
    ] as const;

    expect(
      duels([match('m', { result: { homeScore: 1, awayScore: 1 } })], picks, 'home_away'),
    ).toMatchObject([
      {
        yours: { text: 'Home', points: { kind: 'wrong', points: 0 } },
        theirs: { text: 'Away', points: { kind: 'result', points: 2 } },
      },
    ]);
  });
});

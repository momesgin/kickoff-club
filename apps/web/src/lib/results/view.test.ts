import { describe, expect, it } from 'vitest';

import {
  currentOpenRound,
  everyonesPicks,
  liveMinute,
  matchPickLists,
  matchPicksSheets,
  mostPickedScores,
  noPicksNote,
  picksTabRound,
  resultCards,
  resultsRound,
  roundDetail,
  roundPoints,
  roundStats,
  summariseRounds,
  tapLeagueNotes,
} from './view.ts';

import type { ResultCardsInput, ResultGroup, ResultMatch, RoundSummary } from './view.ts';
import type { PlayerPicks } from '@kickoff/ui';

const at = (iso: string) => new Date(iso);
const now = at('2026-12-13T16:00:00Z');

describe('summariseRounds', () => {
  const round = (
    number: number,
    matches: ResultMatch['status'][],
    kickoffs: string[],
    lockedAt: Date | null = null,
    closesBy: Date | null = null,
  ) => ({
    id: `r${String(number)}`,
    number,
    lockedAt,
    closesBy,
    matches: matches.map((status, i) => ({ status, kickoffAt: at(kickoffs[i] ?? '') })),
  });

  it('marks rounds sealed, live or final', () => {
    const rounds = summariseRounds(
      [
        round(1, ['finished', 'finished'], ['2026-12-06T12:30:00Z', '2026-12-07T14:00:00Z']),
        round(2, ['finished', 'live'], ['2026-12-13T12:30:00Z', '2026-12-13T15:00:00Z']),
        round(3, ['scheduled'], ['2026-12-20T15:00:00Z']),
      ],
      now,
    );
    expect(rounds.map((r) => [r.number, r.state])).toEqual([
      [1, 'final'],
      [2, 'live'],
      [3, 'sealed'],
    ]);
    expect(rounds[2]?.deadline).toEqual(at('2026-12-20T15:00:00Z'));
  });

  it('starts checking for Live at the deadline of a round that is still sealed (#735)', () => {
    const [summary] = summariseRounds(
      [
        round(
          1,
          ['scheduled', 'scheduled'],
          ['2026-12-20T15:00:00Z', '2026-12-20T12:30:00Z'],
          null,
          at('2026-12-20T12:30:00Z'),
        ),
      ],
      now,
    );
    expect(summary).toMatchObject({ state: 'sealed', nextKickoff: at('2026-12-20T12:30:00Z') });
  });

  it('shuts a round at the deadline its picks are sealed to, though the first match is off (#641)', () => {
    const [summary] = summariseRounds(
      [
        round(
          1,
          ['postponed', 'scheduled'],
          ['2026-12-13T15:00:00Z', '2026-12-13T18:00:00Z'],
          null,
          at('2026-12-13T15:00:00Z'),
        ),
      ],
      now,
    );
    expect(summary).toMatchObject({ state: 'ongoing', deadline: at('2026-12-13T15:00:00Z') });
  });

  it('calls a round in progress, not live, while no match is on but some are to come', () => {
    const [summary] = summariseRounds(
      [
        round(
          1,
          ['finished', 'scheduled', 'scheduled'],
          ['2026-12-13T12:30:00Z', '2026-12-15T20:00:00Z', '2026-12-14T20:00:00Z'],
        ),
      ],
      now,
    );
    expect(summary?.state).toBe('ongoing');
    expect(summary?.nextKickoff).toEqual(at('2026-12-14T20:00:00Z'));
  });

  it('waits for the feed to say a match has started before calling the round live', () => {
    const [summary] = summariseRounds(
      [round(1, ['finished', 'scheduled'], ['2026-12-13T12:30:00Z', '2026-12-13T15:00:00Z'])],
      now,
    );
    expect(summary?.state).toBe('ongoing');
    expect(summary?.nextKickoff).toEqual(at('2026-12-13T15:00:00Z'));
  });

  it('calls a round live while a match is on, even with more to come', () => {
    const [summary] = summariseRounds(
      [round(1, ['live', 'scheduled'], ['2026-12-13T15:00:00Z', '2026-12-15T20:00:00Z'])],
      now,
    );
    expect(summary).toEqual({
      id: 'r1',
      number: 1,
      state: 'live',
      deadline: at('2026-12-13T15:00:00Z'),
    });
  });

  it('calls a round in progress while the result of a match that is over is not confirmed (#743)', () => {
    const kickoffAt = at('2026-12-13T12:30:00Z');
    const [summary] = summariseRounds(
      [
        {
          ...round(1, ['finished'], ['2026-12-13T12:30:00Z']),
          matches: [
            { status: 'finished', kickoffAt },
            { status: 'live', ended: true, kickoffAt },
          ],
        },
      ],
      now,
    );
    expect(summary).toMatchObject({ state: 'ongoing', nextKickoff: kickoffAt });
  });

  it('calls a round final when only a rearranged match is left', () => {
    const [summary] = summariseRounds(
      [round(1, ['finished', 'scheduled'], ['2026-11-01T12:30:00Z', '2027-02-10T20:00:00Z'])],
      now,
    );
    expect(summary?.state).toBe('final');
  });

  it('uses the time the round locked as its deadline, and skips rounds with nothing to play', () => {
    const lockedAt = at('2026-12-13T12:30:00Z');
    const rounds = summariseRounds(
      [
        round(1, ['postponed'], ['2026-12-20T12:30:00Z'], lockedAt),
        round(2, ['postponed'], ['2026-12-27T12:30:00Z']),
      ],
      now,
    );
    expect(rounds).toEqual([{ id: 'r1', number: 1, state: 'final', deadline: lockedAt }]);
  });
});

describe('resultsRound', () => {
  const round = (number: number, state: RoundSummary['state'], deadline: string): RoundSummary => ({
    id: `r${String(number)}`,
    number,
    state,
    deadline: at(deadline),
  });
  // Matchweek 18, 19 and 20 of 2026/27.
  const open = (time: string, eighteen: RoundSummary['state'] = 'final') =>
    resultsRound(
      [
        round(18, eighteen, '2026-12-29T20:30:00Z'),
        round(19, 'sealed', '2027-01-01T21:00:00Z'),
        round(20, 'sealed', '2027-01-05T20:30:00Z'),
      ],
      at(time),
    )?.number;

  it('moves to the open round two days before its deadline, not earlier', () => {
    expect(open('2026-12-30T20:59:00Z')).toBe(18);
    expect(open('2026-12-30T21:00:00Z')).toBe(19);
  });

  it('stays while the last round has a match on or still to come', () => {
    expect(open('2027-01-01T12:00:00Z', 'live')).toBe(18);
    expect(open('2027-01-01T12:00:00Z', 'ongoing')).toBe(18);
  });

  it('keeps the last round when no round is open', () => {
    expect(resultsRound([round(38, 'final', '2027-05-30T15:00:00Z')], now)?.number).toBe(38);
  });

  it('shows the first round before the season starts', () => {
    const rounds = [
      round(1, 'sealed', '2027-08-14T15:00:00Z'),
      round(2, 'sealed', '2027-08-21T15:00:00Z'),
    ];
    expect(resultsRound(rounds, now)?.number).toBe(1);
    expect(resultsRound([], now)).toBeUndefined();
  });
});

describe('currentOpenRound', () => {
  const round = (number: number, state: RoundSummary['state'], deadline: string): RoundSummary => ({
    id: `r${String(number)}`,
    number,
    state,
    deadline: at(deadline),
  });

  it('is the open round that locks first, even when a later one has a lower number', () => {
    const rounds = [
      round(17, 'final', '2026-12-26T12:30:00Z'),
      round(18, 'sealed', '2027-01-09T12:30:00Z'),
      round(19, 'sealed', '2027-01-02T12:30:00Z'),
    ];
    expect(currentOpenRound(rounds)?.number).toBe(19);
    expect(currentOpenRound(rounds.slice(0, 1))).toBeUndefined();
  });
});

describe('picksTabRound', () => {
  const deadline = '2026-12-13T12:30:00Z';
  const lastKickoff = '2026-12-14T20:00:00Z';
  type Status = ResultMatch['status'];
  const pick = (
    time: string,
    allPicked: boolean,
    last: { kickoff?: string; status?: Status } = {},
    next = true,
  ) => {
    const rounds = summariseRounds(
      [
        {
          id: 'r17',
          number: 17,
          lockedAt: null,
          closesBy: null,
          matches: [
            { status: 'finished' as const, kickoffAt: at(deadline) },
            { status: 'finished' as const, kickoffAt: at(lastKickoff) },
            ...(last.status === undefined
              ? []
              : [{ status: last.status, kickoffAt: at(last.kickoff ?? lastKickoff) }]),
          ],
        },
        ...(next
          ? [18, 19].map((number) => ({
              id: `r${String(number)}`,
              number,
              lockedAt: null,
              closesBy: null,
              matches: [
                {
                  status: 'scheduled' as const,
                  kickoffAt: at(`2026-12-${String(number + 2)}T15:00:00Z`),
                },
              ],
            }))
          : []),
      ],
      at(time),
    );
    return picksTabRound(rounds, { now: at(time), allPicked })?.number;
  };

  it('keeps the last results for a day after the last match, then moves to the open round', () => {
    expect(pick('2026-12-15T21:59:00Z', false)).toBe(17);
    expect(pick('2026-12-15T22:00:00Z', false)).toBe(18);
  });

  it('moves as soon as the round is done for a player with every pick saved', () => {
    expect(pick('2026-12-14T22:00:00Z', true)).toBe(18);
  });

  it('stays while a match is on or still to come, even with every pick saved', () => {
    expect(pick('2026-12-14T21:00:00Z', true, { status: 'live' })).toBe(17);
    expect(
      pick('2026-12-15T10:00:00Z', true, { status: 'scheduled', kickoff: '2026-12-16T20:00:00Z' }),
    ).toBe(17);
  });

  describe('with the next deadline close', () => {
    // Matchweek 17 and 18 of 2026/27: two days and half an hour between one's last kickoff and
    // the other's first.
    const busy = (time: string, seventeen: Status = 'finished', next = '2026-12-29T19:30:00Z') => {
      const rounds = summariseRounds(
        [
          {
            id: 'r17',
            number: 17,
            lockedAt: null,
            closesBy: null,
            matches: [
              { status: 'finished' as const, kickoffAt: at('2026-12-26T12:30:00Z') },
              { status: seventeen, kickoffAt: at('2026-12-27T19:00:00Z') },
            ],
          },
          {
            id: 'r18',
            number: 18,
            lockedAt: null,
            closesBy: null,
            matches: [{ status: 'scheduled' as const, kickoffAt: at(next) }],
          },
        ],
        at(time),
      );
      return picksTabRound(rounds, { now: at(time), allPicked: false })?.number;
    };

    it('moves before the day after the last match is up', () => {
      expect(busy('2026-12-28T18:59:00Z')).toBe(18);
    });

    it('moves at two days before the deadline, not earlier', () => {
      const next = '2026-12-30T12:00:00Z';
      expect(busy('2026-12-28T11:59:00Z', 'finished', next)).toBe(17);
      expect(busy('2026-12-28T12:00:00Z', 'finished', next)).toBe(18);
    });

    it('stays while the last round has a match on or still to come', () => {
      expect(busy('2026-12-27T20:00:00Z', 'live')).toBe(17);
      expect(busy('2026-12-28T18:59:00Z', 'scheduled')).toBe(17);
    });
  });

  it('does not wait for a postponed match or one moved more than a week', () => {
    const time = '2026-12-16T12:00:00Z';
    expect(pick(time, false, { status: 'postponed', kickoff: '2026-12-16T20:00:00Z' })).toBe(18);
    expect(pick(time, false, { status: 'scheduled', kickoff: '2027-02-10T20:00:00Z' })).toBe(18);
  });

  it('keeps the last round when no round is open', () => {
    expect(pick('2027-06-01T12:00:00Z', false, {}, false)).toBe(17);
    expect(picksTabRound([], { now, allPicked: false })).toBeUndefined();
  });
});

describe('resultCards', () => {
  const team = (shortName: string, mainColour: string) => ({
    shortName,
    mainColour,
    backupColour: '#FFFFFF',
  });
  const match = (
    id: string,
    kickoffAt: string,
    status: ResultMatch['status'],
    result: ResultMatch['result'] = null,
  ): ResultMatch => ({
    id,
    kickoffAt: at(kickoffAt),
    status,
    home: team('Liverpool', '#C8102E'),
    away: team('Brentford', '#E30613'),
    result,
  });
  const input = (overrides: Partial<ResultCardsInput>): ResultCardsInput => ({
    round: { id: 'r', number: 14, state: 'live', deadline: at('2026-12-13T12:30:00Z') },
    matches: [],
    pickStyle: 'home_away',
    revealed: true,
    splits: [],
    myTaps: new Map(),
    timeZone: 'Europe/London',
    ...overrides,
  });

  it('groups matches by kickoff and marks the viewer’s pick right or wrong', () => {
    const groups = resultCards(
      input({
        matches: [
          match('late', '2026-12-13T15:00:00Z', 'finished', { homeScore: 1, awayScore: 1 }),
          match('early', '2026-12-13T12:30:00Z', 'finished', { homeScore: 2, awayScore: 0 }),
          match('other', '2026-12-13T15:00:00Z', 'finished', { homeScore: 0, awayScore: 3 }),
        ],
        splits: [
          { matchId: 'early', side: 'home', players: 12 },
          { matchId: 'late', side: 'away', players: 3 },
        ],
        myTaps: new Map([
          ['early', 'home'],
          ['late', 'home'],
        ]),
      }),
    );

    expect(groups.map((g) => [g.label, g.cards.map((c) => c.id)])).toEqual([
      ['Sun 13 Dec · 12:30', ['early']],
      ['Sun 13 Dec · 15:00', ['late', 'other']],
    ]);
    expect(groups[0]?.cards[0]).toMatchObject({
      status: 'final',
      score: { home: 2, away: 0 },
      split: { home: 12, away: 0 },
      yourPick: 'home',
      outcome: 'right',
      // Brentford's red is too close to Liverpool's, so they change shirts.
      away: { name: 'Brentford', colour: '#FFFFFF' },
    });
    // A draw goes to the away pick in home/away pools.
    expect(groups[1]?.cards[0]).toMatchObject({ yourPick: 'home', outcome: 'wrong' });
    expect(groups[1]?.cards[1]).toMatchObject({ yourPick: null, outcome: 'wrong' });
  });

  it('leaves the split out when there is no league to count it in (#446)', () => {
    const [group] = resultCards(
      input({
        matches: [match('m', '2026-12-13T12:30:00Z', 'finished', { homeScore: 2, awayScore: 0 })],
        splits: undefined,
        myTaps: new Map([['m', 'home']]),
      }),
    );
    expect(group?.cards[0]).toMatchObject({ yourPick: 'home', outcome: 'right' });
    expect(group?.cards[0]).not.toHaveProperty('split');
  });

  it('shows nobody’s picks before the deadline', () => {
    const [group] = resultCards(
      input({
        round: { id: 'r', number: 15, state: 'sealed', deadline: at('2026-12-20T15:00:00Z') },
        matches: [match('m', '2026-12-20T15:00:00Z', 'scheduled')],
        myTaps: new Map([['m', 'home']]),
      }),
    );
    expect(group?.cards[0]).toEqual({
      id: 'm',
      home: expect.anything() as unknown,
      away: expect.anything() as unknown,
      status: 'sealed',
      kickoff: { date: 'Sun 20 Dec', time: '15:00' },
    });
  });

  it('shows live scores, later kickoffs and matches that won’t be played', () => {
    const [early, first, lateFeed, second] = resultCards(
      input({
        pickStyle: 'score',
        matches: [
          {
            ...match('live', '2026-12-13T15:00:00Z', 'live', { homeScore: 1, awayScore: 0 }),
            clock: { minute: 58, addedMinutes: null, paused: false },
          },
          match('kicking', '2026-12-13T15:00:00Z', 'live'),
          // The feed still says not started after kickoff.
          match('late feed', '2026-12-13T15:30:00Z', 'scheduled'),
          match('early', '2026-12-13T11:45:00Z', 'scheduled'),
          match('later', '2026-12-14T16:30:00Z', 'scheduled'),
          match('off', '2026-12-14T16:30:00Z', 'postponed'),
        ],
        splits: [{ matchId: 'live', side: 'draw', players: 2 }],
      }),
    );
    expect(first?.cards).toMatchObject([
      {
        status: 'live',
        score: { home: 1, away: 0 },
        minute: "58'",
        split: { home: 0, away: 0, draw: 2 },
      },
      { status: 'live', score: undefined },
    ]);
    expect(first?.cards[0]).not.toHaveProperty('outcome');
    expect(first?.cards[1]).not.toHaveProperty('minute');
    expect(lateFeed?.cards).toMatchObject([
      { status: 'upcoming', kickoff: { date: 'Sun 13 Dec', time: '15:30' } },
    ]);
    expect(early?.cards).toMatchObject([
      { status: 'upcoming', kickoff: { date: 'Sun 13 Dec', time: '11:45' } },
    ]);
    expect(second?.cards).toMatchObject([
      { status: 'upcoming', kickoff: { date: 'Mon 14 Dec', time: '16:30' }, yourPick: null },
      { status: 'upcoming', kickoff: { date: 'Postponed', time: '–' } },
    ]);
  });

  it('shows full time without points until the result is confirmed (#743)', () => {
    const groups = resultCards(
      input({
        pickStyle: 'score',
        matches: [
          {
            ...match('over', '2026-12-13T12:30:00Z', 'live', { homeScore: 3, awayScore: 1 }),
            ended: true,
          },
        ],
        myScores: new Map([['over', { home: 3, away: 1 }]]),
      }),
    );
    const card = groups[0]?.cards[0];
    expect(card).toMatchObject({
      status: 'ended',
      score: { home: 3, away: 1 },
      yourScore: { home: 3, away: 1 },
    });
    expect(card).not.toHaveProperty('scorePoints');
    expect(roundPoints(groups)).toBeUndefined();
  });

  it('shows the viewer’s typed score and its points in a score league (#469)', () => {
    const [group] = resultCards(
      input({
        pickStyle: 'score',
        myTaps: undefined,
        myScores: new Map([
          ['a', { home: 2, away: 1 }],
          ['b', { home: 3, away: 0 }],
          ['c', { home: 1, away: 1 }],
        ]),
        matches: [
          match('a', '2026-12-13T12:30:00Z', 'finished', { homeScore: 2, awayScore: 1 }),
          match('b', '2026-12-13T12:30:00Z', 'finished', { homeScore: 1, awayScore: 0 }),
          match('c', '2026-12-13T12:30:00Z', 'finished', { homeScore: 0, awayScore: 1 }),
          match('d', '2026-12-13T12:30:00Z', 'finished', { homeScore: 0, awayScore: 1 }),
          match('e', '2026-12-13T12:30:00Z', 'live', { homeScore: 0, awayScore: 0 }),
        ],
      }),
    );
    expect(group?.cards.map((card) => [card.yourScore, card.scorePoints])).toEqual([
      [
        { home: 2, away: 1 },
        { kind: 'exact', points: 3 },
      ],
      [
        { home: 3, away: 0 },
        { kind: 'result', points: 1 },
      ],
      [
        { home: 1, away: 1 },
        { kind: 'wrong', points: 0 },
      ],
      [null, undefined],
      [null, undefined],
    ]);
    // No home/away league, so no tap.
    expect(group?.cards[0]).not.toHaveProperty('yourPick');
  });

  it('holds back picks until the round has been revealed', () => {
    const [group] = resultCards(
      input({
        revealed: false,
        matches: [match('m', '2026-12-13T12:30:00Z', 'finished', { homeScore: 2, awayScore: 0 })],
        myTaps: new Map([['m', 'home']]),
      }),
    );
    expect(group?.cards[0]).not.toHaveProperty('split');
    expect(group?.cards[0]).not.toHaveProperty('yourPick');
    expect(group?.cards[0]).not.toHaveProperty('outcome');
  });
});

describe('liveMinute', () => {
  it('uses the minute from the feed, with added time', () => {
    const clock = { minute: 45, addedMinutes: 2, paused: false };
    expect(liveMinute({ clock })).toBe("45+2'");
    expect(liveMinute({ clock: { ...clock, addedMinutes: null } })).toBe("45'");
  });

  it('shows half-time while play is stopped', () => {
    expect(liveMinute({ clock: { minute: 45, addedMinutes: null, paused: true } })).toBe('HT');
    expect(liveMinute({ clock: { minute: null, addedMinutes: null, paused: true } })).toBe('HT');
  });

  it('shows no minute when the feed sends none (#265)', () => {
    expect(liveMinute({})).toBeUndefined();
    expect(
      liveMinute({ clock: { minute: null, addedMinutes: null, paused: false } }),
    ).toBeUndefined();
  });
});

describe('roundStats', () => {
  const row = (
    membershipId: string,
    name: string | null,
    roundPoints: number,
    roundRank: number,
    tiedWith = 1,
    topCorrect = roundPoints,
  ) => ({
    membershipId,
    name,
    placeholderName: name === null ? 'Imported' : null,
    roundPoints,
    correct: roundPoints,
    roundRank,
    tiedWith,
    topCorrect,
  });

  it('names the round winner and where the viewer finished', () => {
    const stats = roundStats({
      state: 'final',
      pickStyle: 'home_away',
      rows: [row('a', 'Ana', 9, 1), row('b', 'Ben', 8, 2, 2)],
      you: 'b',
      counted: 10,
    });
    expect(stats).toEqual({
      winner: { value: 'Ana', label: 'Round winner · 9 of 10' },
      yours: { value: '8 of 10', label: 'Your correct picks' },
      yourRank: { value: '=2nd', label: 'Your round rank' },
    });
  });

  it('says who is leading while the round is live, and counts shared leads', () => {
    expect(
      roundStats({
        state: 'live',
        pickStyle: 'home_away',
        rows: [row('a', 'Ana', 3, 1, 2), row('b', null, 3, 1, 2)],
        you: 'x',
        counted: 4,
      }),
    ).toEqual({ winner: { value: 'Ana and Imported', label: 'Leading · 3 of 4' } });
    expect(
      roundStats({
        state: 'final',
        pickStyle: 'home_away',
        rows: [row('a', 'Ana', 3, 1, 3), row('b', 'Ben', 3, 1, 3)],
        you: 'a',
        counted: 4,
      }).winner?.value,
    ).toBe('3 players');
  });

  it('uses the most correct picks among the leaders', () => {
    expect(
      roundStats({
        state: 'final',
        pickStyle: 'home_away',
        rows: [row('a', 'Ana', 6, 1, 2, 4), row('b', 'Ben', 6, 1, 2, 4)],
        you: 'x',
        counted: 5,
      }).winner?.label,
    ).toBe('Round winner · 4 of 5');
  });

  it('shows points in a score league, where the winner can have fewer right picks', () => {
    const sara = { ...row('a', 'Sara', 8, 1), correct: 4, topCorrect: 4 };
    const jo = { ...row('b', 'Jo', 7, 2), correct: 5, topCorrect: 5 };
    const input = { pickStyle: 'score', rows: [sara, jo], you: 'b', counted: 10 } as const;
    expect(roundStats({ ...input, state: 'final' })).toEqual({
      winner: { value: 'Sara', label: 'Round winner · 8 points' },
      yours: { value: '7 points', label: 'Your points' },
      yourRank: { value: '2nd', label: 'Your round rank' },
    });
    expect(roundStats({ ...input, state: 'live' }).winner?.label).toBe('Leading · 8 points');
  });

  it('says “1 point” for a single point', () => {
    expect(
      roundStats({
        state: 'live',
        pickStyle: 'score',
        rows: [row('a', 'Ana', 1, 1)],
        you: 'x',
        counted: 1,
      }).winner?.label,
    ).toBe('Leading · 1 point');
  });

  it('calls the viewer “You” when they share the top spot', () => {
    expect(
      roundStats({
        state: 'final',
        pickStyle: 'home_away',
        rows: [row('a', 'Ana', 3, 1, 2), row('b', 'Ben', 3, 1, 2)],
        you: 'b',
        counted: 4,
      }).winner?.value,
    ).toBe('You and Ana');
  });

  it('says who is leading while the round is in progress', () => {
    expect(
      roundStats({
        state: 'ongoing',
        pickStyle: 'home_away',
        rows: [row('a', 'Ana', 3, 1)],
        you: 'x',
        counted: 4,
      }),
    ).toEqual({ winner: { value: 'Ana', label: 'Leading · 3 of 4' } });
  });

  it('has nothing to say before a match has finished or the picks are open', () => {
    const pickStyle = 'home_away';
    const rows = [row('a', 'Ana', 0, 1)];
    expect(roundStats({ state: 'live', pickStyle, rows, you: 'a', counted: 0 })).toEqual({});
    expect(roundStats({ state: 'live', pickStyle, rows: [], you: 'a', counted: 3 })).toEqual({});
    expect(roundStats({ state: 'sealed', pickStyle, rows, you: 'a', counted: 3 })).toEqual({});
  });
});

describe('roundDetail', () => {
  const round = (state: RoundSummary['state']): RoundSummary => ({
    id: 'r',
    number: 14,
    state,
    deadline: at('2026-12-06T12:30:00Z'),
  });
  const winner = { value: 'You and Ana', label: 'Round winner · 8 of 10' };
  const yours = { value: '8 of 10', label: 'Your correct picks' };

  it('names the winner and the viewer’s score', () => {
    expect(roundDetail(round('final'), { winner, yours }, 'Europe/London')).toBe(
      'Won by you and Ana · you 8 of 10',
    );
    expect(
      roundDetail(
        round('final'),
        { winner: { ...winner, value: 'Ana' }, yours: { value: '7 points', label: 'Your points' } },
        'Europe/London',
      ),
    ).toBe('Won by Ana · you 7 points');
    expect(
      roundDetail(round('live'), { winner: { ...winner, value: 'Ana' } }, 'Europe/London'),
    ).toBe('Live · Ana leading');
    expect(
      roundDetail(round('ongoing'), { winner: { ...winner, value: 'Ana' } }, 'Europe/London'),
    ).toBe('Ana leading');
  });

  it('falls back to the date and state', () => {
    expect(roundDetail(round('sealed'), {}, 'Europe/London')).toBe('Sun 6 Dec · Sealed');
    expect(roundDetail(round('final'), {}, 'Europe/London')).toBe('Sun 6 Dec · Finished');
    expect(roundDetail(round('ongoing'), {}, 'Europe/London')).toBe('Sun 6 Dec · In progress');
  });
});

describe('everyonesPicks', () => {
  const team = (shortName: string, code: string, mainColour: string) => ({
    shortName,
    code,
    mainColour,
    backupColour: '#FFFFFF',
  });
  const liv = team('Liverpool', 'LIV', '#C8102E');
  const bre = team('Brentford', 'BRE', '#E30613');
  const row = (
    membershipId: string,
    name: string,
    roundPoints: number,
    roundRank: number,
    tiedWith = 1,
  ) => ({
    membershipId,
    name,
    placeholderName: null,
    roundPoints,
    correct: roundPoints,
    roundRank,
    tiedWith,
  });

  it('shows typed scores and their points in a score league (#469)', () => {
    const { players } = everyonesPicks({
      matches: [
        {
          id: 'm',
          kickoffAt: at('2026-12-13T12:30:00Z'),
          status: 'finished',
          home: liv,
          away: bre,
          result: { homeScore: 2, awayScore: 1 },
        },
        {
          id: 'n',
          kickoffAt: at('2026-12-13T15:00:00Z'),
          status: 'live',
          home: bre,
          away: liv,
          result: { homeScore: 0, awayScore: 0 },
        },
      ],
      standings: [row('a', 'Ana', 3, 1), row('b', 'Ben', 1, 2)],
      picks: [
        { membershipId: 'a', matchId: 'm', side: 'home', score: { home: 2, away: 1 } },
        { membershipId: 'a', matchId: 'n', side: 'draw', score: { home: 1, away: 1 } },
        { membershipId: 'b', matchId: 'm', side: 'home', score: { home: 1, away: 0 } },
      ],
      pickStyle: 'score',
      you: 'b',
    });

    expect(players.map((player) => player.picks)).toEqual([
      {
        m: { side: 'home', score: { home: 2, away: 1 }, points: 3, outcome: 'right' },
        n: { side: 'draw', score: { home: 1, away: 1 } },
      },
      { m: { side: 'home', score: { home: 1, away: 0 }, points: 1, outcome: 'right' } },
    ]);

    const sheets = matchPicksSheets(
      [
        {
          label: 'x',
          cards: [
            {
              id: 'm',
              home: { name: 'Liverpool', colour: '#C8102E' },
              away: { name: 'Brentford', colour: '#FFFFFF' },
              status: 'final',
              score: { home: 2, away: 1 },
            },
          ],
        },
      ],
      players,
      'score',
    );
    expect(sheets.m?.mode).toBe('scores');
    expect(sheets.m?.players).toEqual([
      { id: 'a', name: 'Ana', pick: 'home', score: { home: 2, away: 1 }, points: 'exact' },
      {
        id: 'b',
        name: 'Ben',
        you: true,
        pick: 'home',
        score: { home: 1, away: 0 },
        points: 'result',
      },
    ]);
  });

  it('shows players with their places in the round and marks finished picks', () => {
    const { matches, players } = everyonesPicks({
      matches: [
        {
          id: 'later',
          kickoffAt: at('2026-12-13T15:00:00Z'),
          status: 'live',
          home: bre,
          away: liv,
          result: { homeScore: 0, awayScore: 0 },
        },
        {
          id: 'first',
          kickoffAt: at('2026-12-13T12:30:00Z'),
          status: 'finished',
          home: liv,
          away: bre,
          result: { homeScore: 1, awayScore: 1 },
        },
      ],
      standings: [row('a', 'Ana', 1, 1, 2), row('c', 'Cai', 1, 1, 2), row('b', 'Ben', 0, 3)],
      picks: [
        { membershipId: 'a', matchId: 'first', side: 'away' },
        { membershipId: 'a', matchId: 'later', side: 'home' },
        { membershipId: 'b', matchId: 'first', side: 'home' },
      ],
      pickStyle: 'home_away',
      you: 'b',
    });

    expect(matches.map((m) => [m.id, m.home.code, m.away.code, m.away.colour])).toEqual([
      ['first', 'LIV', 'BRE', '#FFFFFF'],
      ['later', 'BRE', 'LIV', '#FFFFFF'],
    ]);
    expect(players.map((p) => [p.name, p.rank, p.tied, p.you])).toEqual([
      ['Ana', 1, true, false],
      ['Cai', 1, true, false],
      ['Ben', 3, false, true],
    ]);
    // A draw is the away pick's in home/away pools; a live match has no outcome yet.
    expect(players[0]?.picks).toEqual({
      first: { side: 'away', outcome: 'right' },
      later: { side: 'home' },
    });
    expect(players[2]?.picks).toEqual({ first: { side: 'home', outcome: 'wrong' } });
    expect(players[1]?.picks).toEqual({});
  });
});

describe('matchPicksSheets', () => {
  const ful = { name: 'Fulham', colour: '#FFFFFF' };
  const bre = { name: 'Brentford', colour: '#E30613' };
  const groups: ResultGroup[] = [
    {
      label: 'Sat 13 Dec · 12:30',
      cards: [
        { id: 'ft', home: ful, away: bre, status: 'final', score: { home: 0, away: 2 } },
        {
          id: 'live',
          home: bre,
          away: ful,
          status: 'live',
          score: { home: 1, away: 1 },
          minute: "67'",
        },
        {
          id: 'later',
          home: ful,
          away: bre,
          status: 'upcoming',
          kickoff: { date: 'Sun 14 Dec', time: '16:30' },
        },
        {
          id: 'off',
          home: bre,
          away: ful,
          status: 'upcoming',
          kickoff: { date: 'Postponed', time: '–' },
        },
      ],
    },
  ];
  const player = (id: string, name: string, picks: PlayerPicks['picks'], you = false) => ({
    id,
    name,
    rank: 1,
    correct: 0,
    points: 0,
    you,
    picks,
  });
  const players = [
    player(
      'm1',
      'Mo',
      { ft: { side: 'away' as const, outcome: 'right' as const }, live: { side: 'home' as const } },
      true,
    ),
    player('m2', 'Sara', { ft: { side: 'home' as const, outcome: 'wrong' as const } }),
  ];

  it('names each match and says where it stands and how many picked', () => {
    const sheets = matchPicksSheets(groups, players, 'score');
    expect(sheets.ft).toMatchObject({
      title: 'Fulham 0 – 2 Brentford',
      subtitle: 'Full time · 2 picks',
    });
    expect(sheets.live).toMatchObject({
      title: 'Brentford 1 – 1 Fulham',
      subtitle: "Live 67' · 1 pick",
    });
    expect(sheets.later).toMatchObject({
      title: 'Fulham v Brentford',
      subtitle: 'Sun 14 Dec · 16:30 · 0 picks',
    });
    expect(sheets.off?.subtitle).toBe('Postponed · 0 picks');
  });

  it('gives each player their pick for the match, and the winner only at full time', () => {
    const sheets = matchPicksSheets(groups, players, 'score');
    expect(sheets.ft?.winner).toBe('away');
    expect(sheets.ft?.players).toEqual([
      { id: 'm1', name: 'Mo', you: true, pick: 'away' },
      { id: 'm2', name: 'Sara', pick: 'home' },
    ]);
    expect(sheets.live?.winner).toBeUndefined();
    expect(sheets.live?.players).toEqual([
      { id: 'm1', name: 'Mo', you: true, pick: 'home' },
      { id: 'm2', name: 'Sara' },
    ]);
  });

  it('counts a draw as an away win where draws can’t be picked', () => {
    const drawn: ResultGroup[] = [
      {
        label: 'x',
        cards: [{ id: 'd', home: ful, away: bre, status: 'final', score: { home: 1, away: 1 } }],
      },
    ];
    expect(matchPicksSheets(drawn, players, 'home_away').d?.winner).toBe('away');
    expect(matchPicksSheets(drawn, players, 'score').d?.winner).toBe('draw');
  });
});

describe('matchPickLists', () => {
  const ars = { name: 'Arsenal', colour: '#d8232a' };
  const eve = { name: 'Everton', colour: '#1d4ed8' };
  const groups: ResultGroup[] = [
    {
      label: 'Sat 26 Dec · 05:30',
      cards: [{ id: 'm', home: ars, away: eve, status: 'final', score: { home: 2, away: 1 } }],
    },
  ];
  const player = (id: string, name: string, picks: PlayerPicks['picks'], you = false) => ({
    id,
    name,
    rank: 1,
    correct: 0,
    points: 0,
    you,
    picks,
  });

  it('lists you first, then by points, then by name, with no pick last, in a score league', () => {
    const players = [
      player('r', 'Reza', {}),
      player('s', 'Sara', {
        m: { side: 'draw', score: { home: 1, away: 1 }, points: 0, outcome: 'wrong' },
      }),
      player('e', 'Emad', {
        m: { side: 'home', score: { home: 3, away: 1 }, points: 1, outcome: 'right' },
      }),
      player('a', 'Ali', {
        m: { side: 'home', score: { home: 2, away: 1 }, points: 3, outcome: 'right' },
      }),
      player(
        'mo',
        'Mo',
        { m: { side: 'home', score: { home: 1, away: 0 }, points: 1, outcome: 'right' } },
        true,
      ),
    ];
    expect(matchPickLists(groups, players, 'score').m).toEqual([
      {
        id: 'mo',
        name: 'Mo',
        you: true,
        score: { home: 1, away: 0 },
        points: { kind: 'result', points: 1 },
      },
      { id: 'a', name: 'Ali', score: { home: 2, away: 1 }, points: { kind: 'exact', points: 3 } },
      { id: 'e', name: 'Emad', score: { home: 3, away: 1 }, points: { kind: 'result', points: 1 } },
      { id: 's', name: 'Sara', score: { home: 1, away: 1 }, points: { kind: 'wrong', points: 0 } },
      { id: 'r', name: 'Reza' },
    ]);
  });

  it('gives Home or Away and right or wrong in a home or away league, right ones first', () => {
    const players = [
      player('h', 'Hamid', { m: { side: 'away', outcome: 'wrong' } }),
      player('a', 'Ali', { m: { side: 'home', outcome: 'right' } }),
      player('s', 'Saeed', {}),
    ];
    expect(matchPickLists(groups, players, 'home_away').m).toEqual([
      { id: 'a', name: 'Ali', side: 'home', outcome: 'right' },
      { id: 'h', name: 'Hamid', side: 'away', outcome: 'wrong' },
      { id: 's', name: 'Saeed' },
    ]);
  });
});

describe('mostPickedScores', () => {
  const ars = { name: 'Arsenal', colour: '#d8232a' };
  const eve = { name: 'Everton', colour: '#1d4ed8' };
  const groups: ResultGroup[] = [
    {
      label: 'Sat 26 Dec · 05:30',
      cards: [
        { id: 'ft', home: ars, away: eve, status: 'final', score: { home: 2, away: 1 } },
        { id: 'live', home: eve, away: ars, status: 'live', score: { home: 0, away: 0 } },
        { id: 'none', home: ars, away: eve, status: 'final', score: { home: 1, away: 0 } },
      ],
    },
  ];
  const count = (matchId: string, home: number, away: number, players: number) => ({
    matchId,
    score: { home, away },
    players,
  });

  it('keeps the three most picked scores per match, with shares and points at full time', () => {
    const lists = mostPickedScores(groups, [
      count('ft', 2, 1, 31),
      count('ft', 1, 1, 18),
      count('ft', 2, 0, 12),
      count('ft', 0, 2, 12),
      count('ft', 3, 3, 27),
      count('live', 1, 0, 3),
      count('live', 0, 1, 1),
    ]);
    expect(lists.ft).toEqual([
      { score: { home: 2, away: 1 }, share: 31, points: { kind: 'exact', points: 3 } },
      { score: { home: 3, away: 3 }, share: 27, points: { kind: 'wrong', points: 0 } },
      { score: { home: 1, away: 1 }, share: 18, points: { kind: 'wrong', points: 0 } },
    ]);
    // Still playing: no points yet.
    expect(lists.live).toEqual([
      { score: { home: 1, away: 0 }, share: 75 },
      { score: { home: 0, away: 1 }, share: 25 },
    ]);
    expect(lists.none).toBeUndefined();
  });

  it('breaks a tie on players with the lower score first', () => {
    expect(
      mostPickedScores(groups, [
        count('ft', 2, 0, 1),
        count('ft', 0, 2, 1),
        count('ft', 1, 0, 1),
      ]).ft?.map((entry) => entry.score),
    ).toEqual([
      { home: 1, away: 0 },
      { home: 0, away: 2 },
      { home: 2, away: 0 },
    ]);
  });
});

describe('roundPoints', () => {
  const card = (
    id: string,
    status: ResultGroup['cards'][number]['status'],
    extra: Partial<ResultGroup['cards'][number]> = {},
  ): ResultGroup['cards'][number] => ({
    id,
    home: { name: 'Arsenal', colour: '#d8232a' },
    away: { name: 'Everton', colour: '#1d4ed8' },
    status,
    ...extra,
  });

  it('adds up the points of finished matches and counts exact scores and right results', () => {
    const groups: ResultGroup[] = [
      {
        label: 'Sat 26 Dec · 05:30',
        cards: [
          card('a', 'final', {
            yourScore: { home: 2, away: 1 },
            scorePoints: { kind: 'exact', points: 3 },
          }),
          card('b', 'final', {
            yourScore: { home: 1, away: 3 },
            scorePoints: { kind: 'result', points: 1 },
          }),
          card('c', 'corrected', {
            yourScore: { home: 2, away: 0 },
            scorePoints: { kind: 'wrong', points: 0 },
          }),
          card('d', 'final', { yourScore: null }),
          card('e', 'live', { yourScore: { home: 1, away: 0 } }),
        ],
      },
    ];
    expect(roundPoints(groups)).toEqual({ points: 4, exact: 1, result: 1 });
  });

  it('is empty before a match has finished', () => {
    expect(
      roundPoints([
        { label: 'x', cards: [card('a', 'live', { yourScore: { home: 1, away: 0 } })] },
      ]),
    ).toBeUndefined();
  });

  it('is empty for a player in no score league', () => {
    expect(
      roundPoints([{ label: 'x', cards: [card('a', 'final', { yourPick: 'home' })] }]),
    ).toBeUndefined();
  });

  it('gives 0 points when no typed score earned any', () => {
    expect(roundPoints([{ label: 'x', cards: [card('a', 'final', { yourScore: null })] }])).toEqual(
      { points: 0, exact: 0, result: 0 },
    );
  });
});

describe('tapLeagueNotes', () => {
  const leagues = [
    { poolId: 'a', poolName: 'Brothers', pickStyle: 'home_away' as const },
    { poolId: 'b', poolName: 'Everyone’s EPL', pickStyle: 'score' as const },
  ];
  const meta = 'Your score counts as Home or Away. A draw counts as Away.';

  it('gives a home or away league how many the player got right, linking to its table', () => {
    expect(
      tapLeagueNotes(
        leagues,
        [
          { poolId: 'a', correct: 6 },
          { poolId: 'b', correct: 4 },
        ],
        9,
      ),
    ).toEqual([{ poolId: 'a', name: 'Brothers: 6 of 9 right', meta, href: '/leagues/a/table' }]);
  });

  it('shows only the name before a match has finished or the round is counted', () => {
    expect(tapLeagueNotes(leagues, [], 9)).toMatchObject([{ name: 'Brothers', meta }]);
    expect(tapLeagueNotes(leagues, [{ poolId: 'a', correct: 0 }], 0)).toMatchObject([
      { name: 'Brothers' },
    ]);
  });

  it('gives nothing to a player in no home or away league', () => {
    expect(tapLeagueNotes(leagues.slice(1), [{ poolId: 'b', correct: 4 }], 9)).toEqual([]);
  });
});

describe('noPicksNote', () => {
  const round = (number: number, state: RoundSummary['state'], deadline: string): RoundSummary => ({
    id: `r${String(number)}`,
    number,
    state,
    deadline: at(deadline),
  });
  const past = round(17, 'final', '2026-12-26T12:30:00Z');
  const open = round(18, 'sealed', '2027-01-02T12:30:00Z');
  const input = {
    round: past,
    picked: 0,
    joinedAt: at('2026-12-01T09:00:00Z'),
    roundLabel: 'matchweek',
  };

  it('says the player made no picks', () => {
    expect(noPicksNote(input)).toBe('You made no picks this matchweek.');
    expect(noPicksNote({ ...input, joinedAt: null })).toBe('You made no picks this matchweek.');
  });

  it('says the player joined after its deadline', () => {
    expect(noPicksNote({ ...input, joinedAt: at('2026-12-27T09:00:00Z') })).toBe(
      'You joined after this matchweek.',
    );
  });

  it('says nothing about a round with picks, or one still open', () => {
    expect(noPicksNote({ ...input, picked: 1 })).toBeUndefined();
    expect(noPicksNote({ ...input, round: open })).toBeUndefined();
  });
});

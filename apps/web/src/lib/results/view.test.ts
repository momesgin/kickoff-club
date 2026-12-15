import { describe, expect, it } from 'vitest';

import {
  defaultRound,
  everyonesPicks,
  liveMinute,
  resultCards,
  roundDetail,
  roundStats,
  summariseRounds,
} from './view.ts';

import type { ResultCardsInput, ResultMatch, RoundSummary } from './view.ts';

const at = (iso: string) => new Date(iso);
const now = at('2026-12-13T16:00:00Z');

describe('summariseRounds', () => {
  const round = (
    number: number,
    matches: ResultMatch['status'][],
    kickoffs: string[],
    lockedAt: Date | null = null,
  ) => ({
    id: `r${String(number)}`,
    number,
    lockedAt,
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

describe('defaultRound', () => {
  const summary = (number: number, state: RoundSummary['state']): RoundSummary => ({
    id: `r${String(number)}`,
    number,
    state,
    deadline: now,
  });

  it('shows the latest round past its deadline', () => {
    expect(
      defaultRound([summary(1, 'final'), summary(2, 'live'), summary(3, 'sealed')])?.number,
    ).toBe(2);
  });

  it('shows the first round before the season starts', () => {
    expect(defaultRound([summary(1, 'sealed'), summary(2, 'sealed')])?.number).toBe(1);
    expect(defaultRound([])).toBeUndefined();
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
    mine: new Map(),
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
        mine: new Map([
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

  it('shows nobody’s picks before the deadline', () => {
    const [group] = resultCards(
      input({
        round: { id: 'r', number: 15, state: 'sealed', deadline: at('2026-12-20T15:00:00Z') },
        matches: [match('m', '2026-12-20T15:00:00Z', 'scheduled')],
        mine: new Map([['m', 'home']]),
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
        pickStyle: 'home_draw_away',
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

  it('holds back picks until the round has been revealed', () => {
    const [group] = resultCards(
      input({
        revealed: false,
        matches: [match('m', '2026-12-13T12:30:00Z', 'finished', { homeScore: 2, awayScore: 0 })],
        mine: new Map([['m', 'home']]),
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
  const row = (membershipId: string, name: string | null, roundPoints: number) => ({
    membershipId,
    name,
    placeholderName: name === null ? 'Imported' : null,
    roundPoints,
    correct: roundPoints,
  });

  it('names the round winner and where the viewer finished', () => {
    const stats = roundStats({
      state: 'final',
      standings: [row('a', 'Ana', 9), row('b', 'Ben', 8), row('c', 'Cai', 8), row('d', null, 4)],
      you: 'b',
      counted: 10,
    });
    expect(stats).toEqual({
      winner: { value: 'Ana', label: 'Round winner · 9 of 10' },
      yourCorrect: { value: '8 of 10', label: 'Your correct picks' },
      yourRank: { value: '=2nd', label: 'Your round rank' },
    });
  });

  it('says who is leading while the round is live, and counts shared leads', () => {
    expect(
      roundStats({
        state: 'live',
        standings: [row('a', 'Ana', 3), row('b', null, 3)],
        you: 'x',
        counted: 4,
      }),
    ).toEqual({ winner: { value: 'Ana and Imported', label: 'Leading · 3 of 4' } });
    expect(
      roundStats({
        state: 'final',
        standings: [row('a', 'Ana', 3), row('b', 'Ben', 3), row('c', 'Cai', 3)],
        you: 'a',
        counted: 4,
      }).winner?.value,
    ).toBe('3 players');
  });

  it('calls the viewer “You” when they share the top spot', () => {
    expect(
      roundStats({
        state: 'final',
        standings: [row('a', 'Ana', 3), row('b', 'Ben', 3), row('c', 'Cai', 1)],
        you: 'b',
        counted: 4,
      }).winner?.value,
    ).toBe('You and Ana');
  });

  it('says who is leading while the round is in progress', () => {
    expect(
      roundStats({ state: 'ongoing', standings: [row('a', 'Ana', 3)], you: 'x', counted: 4 }),
    ).toEqual({ winner: { value: 'Ana', label: 'Leading · 3 of 4' } });
  });

  it('has nothing to say before a match has finished or the picks are open', () => {
    const standings = [row('a', 'Ana', 0)];
    expect(roundStats({ state: 'live', standings, you: 'a', counted: 0 })).toEqual({});
    expect(roundStats({ state: 'live', standings: [], you: 'a', counted: 3 })).toEqual({});
    expect(roundStats({ state: 'sealed', standings, you: 'a', counted: 3 })).toEqual({});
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
  const yourCorrect = { value: '8 of 10', label: 'Your correct picks' };

  it('names the winner and the viewer’s score', () => {
    expect(roundDetail(round('final'), { winner, yourCorrect }, 'Europe/London')).toBe(
      'Won by you and Ana · you 8 of 10',
    );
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
  const row = (membershipId: string, name: string, roundPoints: number) => ({
    membershipId,
    name,
    placeholderName: null,
    roundPoints,
    correct: roundPoints,
  });

  it('ranks players by round points and marks finished picks', () => {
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
      standings: [row('b', 'Ben', 0), row('c', 'Cai', 1), row('a', 'Ana', 1)],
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

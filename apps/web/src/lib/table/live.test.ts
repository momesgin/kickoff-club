import { describe, expect, it } from 'vitest';

import { tableRefresh } from './live.ts';

import type { MatchStatus } from '@kickoff/core';

const match = (kickoff: string, status: MatchStatus) => ({ kickoffAt: new Date(kickoff), status });

const saturday = [
  {
    matches: [
      match('2026-12-19T12:30:00Z', 'finished'),
      match('2026-12-19T15:00:00Z', 'scheduled'),
    ],
  },
  { matches: [match('2026-12-26T15:00:00Z', 'scheduled')] },
];

const at = (iso: string) => tableRefresh(saturday, new Date(iso));

describe('tableRefresh', () => {
  it('reloads while a match is being played', () => {
    expect(at('2026-12-19T13:15:00Z')).toEqual({ on: true });
  });

  it('keeps reloading after full time, until the result has had time to settle', () => {
    expect(at('2026-12-19T14:50:00Z')).toEqual({ on: true });
  });

  it('waits for the next kickoff once the last match has settled', () => {
    expect(
      tableRefresh(
        [{ matches: [match('2026-12-19T12:30:00Z', 'finished')] }, saturday[1] ?? { matches: [] }],
        new Date('2026-12-19T16:00:00Z'),
      ),
    ).toEqual({ on: false, nextKickoff: new Date('2026-12-26T15:00:00Z') });
  });

  it('reloads from kickoff even before the feed says the match started', () => {
    expect(at('2026-12-19T15:01:00Z')).toEqual({ on: true });
  });

  it('keeps reloading while a late match has not reported full time', () => {
    const late = [{ matches: [match('2026-12-19T12:30:00Z', 'live')] }];
    expect(tableRefresh(late, new Date('2026-12-19T17:00:00Z'))).toEqual({ on: true });
  });

  it('ignores postponed matches', () => {
    const postponed = [{ matches: [match('2026-12-19T12:30:00Z', 'postponed')] }];
    expect(tableRefresh(postponed, new Date('2026-12-19T13:00:00Z'))).toEqual({ on: false });
  });

  it('stops for good once the season is over', () => {
    expect(at('2026-12-27T12:00:00Z')).toEqual({ on: false });
  });
});

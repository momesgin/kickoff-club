import { describe, expect, it } from 'vitest';

import { matchesOn, pollDays } from './live-window.ts';

import type { ProviderMatch } from './provider.ts';

const match = (iso: string, status: ProviderMatch['status'] = 'scheduled'): ProviderMatch => ({
  externalId: iso,
  round: 15,
  stage: 'REGULAR_SEASON',
  kickoffAt: new Date(iso),
  status,
  homeTeamExternalId: '1',
  awayTeamExternalId: '2',
  homeTeamCode: 'ARS',
  awayTeamCode: 'CHE',
  score: null,
});

// Saturday: 12:30 finished, 15:00 live, 17:30 still to come, one postponed. Sunday 14:00.
const saturday = [
  match('2026-12-12T12:30:00Z', 'finished'),
  match('2026-12-12T15:00:00Z', 'live'),
  match('2026-12-12T17:30:00Z'),
  match('2026-12-12T15:00:00Z', 'postponed'),
  match('2026-12-13T14:00:00Z'),
];

const on = (iso: string) => matchesOn(saturday, new Date(iso)).map((m) => m.externalId);

describe('matchesOn', () => {
  it('is empty before the first kickoff', () => {
    expect(on('2026-12-12T12:29:00Z')).toEqual([]);
  });

  it('starts at kickoff', () => {
    expect(on('2026-12-12T12:30:00Z')).toEqual(['2026-12-12T12:30:00Z']);
  });

  it('covers every match on or just finished, but not postponed ones', () => {
    expect(on('2026-12-12T15:10:00Z')).toEqual(['2026-12-12T12:30:00Z', '2026-12-12T15:00:00Z']);
  });

  it('keeps a finished match for three hours after kickoff, then lets it go', () => {
    expect(on('2026-12-12T15:29:00Z')).toHaveLength(2);
    expect(on('2026-12-12T15:31:00Z')).toEqual(['2026-12-12T15:00:00Z']);
  });

  it('keeps a match that never reported full time for up to 12 hours', () => {
    // The 15:00 match is still "live" and the 17:30 one never left "scheduled".
    expect(on('2026-12-13T02:59:00Z')).toHaveLength(2);
    expect(on('2026-12-13T03:01:00Z')).toEqual(['2026-12-12T17:30:00Z']);
    expect(on('2026-12-13T05:31:00Z')).toEqual([]);
  });

  it('picks up the next day', () => {
    expect(on('2026-12-13T14:05:00Z')).toEqual(['2026-12-13T14:00:00Z']);
  });
});

describe('pollDays', () => {
  it('asks about today alone in the afternoon', () => {
    expect(pollDays(new Date('2026-12-12T15:00:00Z'))).toEqual({
      from: '2026-12-12',
      to: '2026-12-12',
    });
  });

  it('reaches back to yesterday in the small hours, for late finishers', () => {
    expect(pollDays(new Date('2026-12-13T02:00:00Z'))).toEqual({
      from: '2026-12-12',
      to: '2026-12-13',
    });
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  correctionNote,
  correctRoundMatches,
  maxReasonLength,
  outcomeWords,
  parseCorrection,
  scoreLine,
  statusLabel,
} from './corrections.ts';

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe('parseCorrection (#44)', () => {
  it('reads a corrected score', () => {
    expect(
      parseCorrection(form({ kind: 'score', home: '2', away: '1', reason: ' Late  goal ' })),
    ).toEqual({
      ok: true,
      value: { kind: 'score', homeScore: 2, awayScore: 1, reason: 'Late goal' },
    });
  });

  it('drops the scores for postponed and void', () => {
    expect(
      parseCorrection(form({ kind: 'void', home: '2', away: '1', reason: 'Abandoned' })),
    ).toEqual({
      ok: true,
      value: { kind: 'void', homeScore: null, awayScore: null, reason: 'Abandoned' },
    });
  });

  it.each([
    [{ kind: 'other', reason: 'x' }, 'Choose what to correct.'],
    [{ kind: 'score', home: '1', away: '1', reason: '  ' }, 'Add a reason'],
    [{ kind: 'score', home: '1', reason: 'x' }, 'Enter both scores.'],
    [{ kind: 'score', home: '-1', away: '1', reason: 'x' }, 'Enter both scores.'],
    [{ kind: 'score', home: '31', away: '1', reason: 'x' }, 'Enter both scores.'],
    [
      { kind: 'score', home: '1', away: '1', reason: 'a'.repeat(maxReasonLength + 1) },
      'characters or fewer',
    ],
  ])('refuses %o', (fields, error) => {
    const parsed = parseCorrection(form(fields));
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toContain(error);
  });
});

describe('correctRoundMatches', () => {
  const matches = [
    {
      id: 'a',
      status: 'finished',
      result: { homeScore: 1, awayScore: 1, outcome: 'draw' as const },
    },
    {
      id: 'b',
      status: 'finished',
      result: { homeScore: 0, awayScore: 0, outcome: 'draw' as const },
    },
    { id: 'c', status: 'live', result: null },
    {
      id: 'd',
      status: 'finished',
      result: { homeScore: 3, awayScore: 0, outcome: 'home' as const },
    },
  ];

  it('applies the pool’s corrections and leaves the other matches alone', () => {
    const corrected = correctRoundMatches(matches, [
      { matchId: 'a', kind: 'score', homeScore: 1, awayScore: 2 },
      { matchId: 'b', kind: 'void', homeScore: null, awayScore: null },
      { matchId: 'c', kind: 'postponed', homeScore: null, awayScore: null },
    ]);
    expect(corrected).toEqual([
      { id: 'a', status: 'finished', result: { homeScore: 1, awayScore: 2, outcome: 'away' } },
      { id: 'b', status: 'cancelled', result: null },
      { id: 'c', status: 'postponed', result: null },
      matches[3],
    ]);
  });
});

describe('words for the results list', () => {
  it('writes the note under a corrected match', () => {
    expect(correctionNote({ feedScore: '1–1', correctedByName: 'Mo' })).toBe('Feed said 1–1 · Mo');
    expect(correctionNote({ feedScore: null, correctedByName: null })).toBe('Feed had no score');
  });

  it('writes scores and states', () => {
    expect(scoreLine(2, 1)).toBe('2–1');
    expect(outcomeWords(2, 1, 'Brentford', 'Newcastle')).toBe('Brentford win');
    expect(outcomeWords(0, 1, 'Brentford', 'Newcastle')).toBe('Newcastle win');
    expect(outcomeWords(1, 1, 'Brentford', 'Newcastle')).toBe('draw');
    expect(statusLabel('finished')).toBe('FT');
    expect(statusLabel('cancelled')).toBe('Void');
    expect(statusLabel('scheduled')).toBe('Not started');
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { fitNames, fitText, recapFileName, recapHeight } from './draw.ts';

import type { RecapPicture } from './view.ts';

/** Every letter is 10 wide. */
const context = {
  measureText: (text: string) => ({ width: Array.from(text).length * 10 }),
} as unknown as CanvasRenderingContext2D;

describe('fitText', () => {
  it('keeps text that fits', () => {
    expect(fitText(context, 'Sara', 40)).toBe('Sara');
  });

  it('cuts text that doesn’t, without a space before the dots', () => {
    expect(fitText(context, 'Alexander', 60)).toBe('Alexa…');
    expect(fitText(context, 'Alex Smith', 60)).toBe('Alex…');
  });

  it('never cuts an emoji in half', () => {
    expect(fitText(context, '🎉🎉🎉🎉', 30)).toBe('🎉🎉…');
  });
});

describe('fitNames', () => {
  it('puts the winners on one line', () => {
    expect(fitNames(context, ['Sara', 'Kaveh', 'Mo'], 200)).toBe('Sara & Kaveh & Mo');
    expect(fitNames(context, ['Sara'], 200)).toBe('Sara');
  });

  it('cuts the longest names first when they don’t fit', () => {
    expect(fitNames(context, ['Christopher', 'Alexandria', 'Mo'], 200)).toBe(
      'Chris… & Alexa… & Mo',
    );
  });
});

describe('recapHeight', () => {
  const row = { place: '1', name: 'Sara', roundPoints: '+1', total: '1', winner: true };
  const picture: RecapPicture = {
    league: 'Office Picks',
    round: 'Matchweek 17',
    winnerLabel: 'Round winner',
    winners: ['Sara'],
    points: '14 points',
    rows: [row],
  };

  it('grows with the rows, not with the winners', () => {
    const height = recapHeight(picture);
    expect(recapHeight({ ...picture, rows: [row, row] })).toBeGreaterThan(height);
    expect(recapHeight({ ...picture, winners: ['Sara', 'Jo'] })).toBe(height);
  });
});

describe('recapFileName', () => {
  it('names the round', () => {
    expect(recapFileName({ round: 'Matchweek 17' })).toBe('kickoff-club-matchweek-17.png');
  });
});

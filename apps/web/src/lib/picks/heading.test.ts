// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { kickoffHeading } from './heading.ts';

describe('kickoffHeading', () => {
  it('shows the date once per day, on its first kickoff', () => {
    const labels = [
      'Sat 13 Dec · 12:30',
      'Sat 13 Dec · 15:00',
      'Sat 13 Dec · 17:30',
      'Sun 14 Dec · 15:00',
      'Sun 14 Dec · 17:30',
    ];
    expect(labels.map((label, index) => kickoffHeading(label, labels[index - 1]))).toEqual([
      'Sat 13 Dec · 12:30',
      '15:00',
      '17:30',
      'Sun 14 Dec · 15:00',
      '17:30',
    ]);
  });

  it('keeps the date when the next day has the same kickoff time', () => {
    expect(kickoffHeading('Sun 14 Dec · 15:00', 'Sat 13 Dec · 15:00')).toBe('Sun 14 Dec · 15:00');
  });
});

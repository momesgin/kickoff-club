import { describe, expect, it } from 'vitest';

import { waveAt } from './wave.ts';

const everySecond = Array.from({ length: 40 }, (_, i) => i / 10);
const reach = (along: number) =>
  Math.max(...everySecond.map((seconds) => Math.abs(waveAt(along, seconds).offset)));

describe('waveAt', () => {
  it('moves the free end more than the held edge, and never far', () => {
    expect(reach(1)).toBeGreaterThan(reach(0) * 2);
    expect(reach(1)).toBeLessThanOrEqual(0.03);
  });

  it('carries each fold from the held edge to the free end', () => {
    // A quarter of a fold further along, the same fold arrives a quarter of a period later.
    const here = waveAt(0.25, 1);
    const later = waveAt(0.25 + 0.125, 1 + 0.9);
    expect(later.light).toBeCloseTo(here.light);
  });

  it('keeps some of the logo in the darkest fold', () => {
    const light = everySecond.map((seconds) => waveAt(0.5, seconds).light);
    expect(Math.min(...light)).toBeGreaterThan(0.2);
    expect(Math.max(...light)).toBeLessThanOrEqual(1);
  });
});

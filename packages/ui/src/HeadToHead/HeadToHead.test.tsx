import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HeadToHead } from './HeadToHead.tsx';

const stats = [
  { label: 'Points', you: 118, them: 109 },
  { label: 'Exact scores', you: 0, them: 0 },
];

const show = () =>
  render(
    <HeadToHead
      yourName="Mo"
      theirName="Ali"
      won={{ you: 9, them: 6 }}
      wonLabel="matchweeks won"
      drawn={2}
      stats={stats}
    />,
  );

const shares = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>('[style]')].map((bar) =>
    Number(bar.style.getPropertyValue('--share')),
  );

describe('HeadToHead', () => {
  it('says the score in one sentence for screen readers', () => {
    show();
    expect(screen.getByText('You 9, Ali 6, matchweeks won. 2 drawn.')).toBeTruthy();
  });

  it('names whose number each one is', () => {
    show();
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual([
      'You 118',
      'Ali 109',
      'You 0',
      'Ali 0',
    ]);
  });

  it('splits each bar by the two numbers, and evenly when both are 0', () => {
    const [points, exact] = shares(show().container);
    expect(points).toBeCloseTo(118 / 227);
    expect(exact).toBe(0.5);
  });
});

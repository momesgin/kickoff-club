import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RoundPoints } from './RoundPoints.tsx';

afterEach(cleanup);

const cards = () => {
  const values = screen.getAllByRole('definition').map((value) => value.textContent);
  return screen.getAllByRole('term').map((label, i) => [label.textContent, values[i]]);
};

describe('RoundPoints', () => {
  it('shows the points, exact scores and right results', () => {
    render(<RoundPoints summary={{ points: 11, exact: 3, result: 2 }} roundLabel="matchweek" />);

    expect(screen.getByRole('region', { name: 'Your points this matchweek' })).toBeTruthy();
    expect(cards()).toEqual([
      ['Your points', '11'],
      ['Exact scores', '3'],
      ['Right results', '2'],
    ]);
  });

  it('counts one in the singular', () => {
    render(<RoundPoints summary={{ points: 4, exact: 1, result: 1 }} roundLabel="matchweek" />);

    expect(cards()).toEqual([
      ['Your points', '4'],
      ['Exact score', '1'],
      ['Right result', '1'],
    ]);
  });
});

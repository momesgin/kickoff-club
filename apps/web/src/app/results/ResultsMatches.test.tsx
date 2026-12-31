import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ResultsMatches } from './ResultsMatches.tsx';

describe('ResultsMatches', () => {
  afterEach(cleanup);

  it('shows each date once, above the first kickoff of the day', () => {
    render(
      <ResultsMatches
        groups={[
          { label: 'Sat 26 Dec · 12:30', cards: [] },
          { label: 'Sat 26 Dec · 15:00', cards: [] },
          { label: 'Sun 27 Dec · 15:00', cards: [] },
        ]}
      />,
    );
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Sat 26 Dec · 12:30',
      '15:00',
      'Sun 27 Dec · 15:00',
    ]);
  });
});

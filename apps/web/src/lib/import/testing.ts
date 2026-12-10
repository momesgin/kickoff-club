import type { Screenshot } from '@kickoff/import';

/** A clean three-player grid over two matches (made-up names), for tests. */
export const sampleGrid = (overrides: Partial<Screenshot> = {}): Screenshot => ({
  kind: 'picks_grid',
  matches: [
    { home: 'Arsenal', away: 'Chelsea' },
    { home: 'Everton', away: 'Fulham' },
  ],
  has_result_colours: true,
  picks: [
    {
      name: 'Robin',
      cells: [
        { pick: 'Home', highlighted: true },
        { pick: 'Away', highlighted: false },
      ],
    },
    {
      name: 'Sam',
      cells: [
        { pick: 'Home', highlighted: true },
        { pick: 'Home', highlighted: true },
      ],
    },
    {
      name: 'Jo',
      cells: [
        { pick: 'Away', highlighted: false },
        { pick: 'Home', highlighted: true },
      ],
    },
  ],
  standings: [],
  doubts: [],
  ...overrides,
});

/** A clean two-player table, for tests. */
export const sampleTable = (): Screenshot => ({
  kind: 'standings',
  matches: [],
  has_result_colours: false,
  picks: [],
  standings: [
    { rank: 1, name: 'Sam', won: 15, lost: 5, points: 15 },
    { rank: 2, name: 'Robin', won: 12, lost: 8, points: 12 },
  ],
  doubts: [],
});

import { placeLabel } from '@kickoff/core';

import type { PoolRecap, RecapStanding } from '@kickoff/core';
import type { SeasonLeaders, SeasonStanding } from '@kickoff/email';

/**
 * The reader's recap for an email. The first-place line is left out for anyone who is first
 * themselves, since their own line says so.
 */
export const emailRecap = (
  standing: RecapStanding | null,
  { tableSize, leaders }: Pick<PoolRecap, 'tableSize' | 'leaders'>,
): { readonly standing: SeasonStanding | null; readonly leaders: SeasonLeaders | null } => ({
  standing:
    standing === null
      ? null
      : {
          place: placeLabel(standing.rank),
          shared: standing.shared,
          tableSize,
          points: standing.points,
          correct: standing.correct,
          exact: standing.exact,
          picks: standing.picks,
          rounds: standing.rounds,
        },
  leaders: standing === null || standing.rank === 1 ? null : leaders,
});

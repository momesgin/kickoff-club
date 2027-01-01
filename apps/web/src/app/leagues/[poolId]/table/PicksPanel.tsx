import {
  hasPickedRound,
  listPoolLogoVersions,
  listRoundBoardRowsOf,
  listRoundMatches,
  listRoundPicks,
  listTeamLogoVersions,
  loadRoundTurnout,
} from '@kickoff/db';
import { Badge, Icon, TablePicks } from '@kickoff/ui';

import { database } from '../../../../lib/db.ts';
import { AppLink } from '../../../../lib/nav.tsx';
import { countsRound } from '../../../../lib/pools/start.ts';
import { withTeamLogos } from '../../../../lib/pools/team-logos.ts';
import { currentOpenRound, picksTabRound } from '../../../../lib/results/view.ts';
import { tablePicksView } from '../../../../lib/table/picks.ts';
import styles from './table.module.css';

import type { RoundSummary } from '../../../../lib/results/view.ts';
import type { PlayerPool } from '@kickoff/db';
import type { Route } from 'next';

/** The Picks tab lists who is in up to this many players, and so does the panel. */
const NAME_WHO_IS_IN_UP_TO = 12;

interface PanelRow {
  readonly id: string;
  readonly name: string;
  readonly you?: boolean;
}

/**
 * The Picks panel beside the season table from 68.75rem (#723): one round's picks, each player's
 * on the same line as their row in the table, and arrows to the rounds either side. It opens on
 * the round the Picks tab opens on; `roundNumber` comes from `?round=`. Before the deadline it
 * shows only who is in, as the Picks tab does, and never a pick.
 */
export async function PicksPanel({
  pool,
  userId,
  timeZone,
  rounds,
  scored,
  roundNumber,
  rows,
  aroundYou,
  href,
  className,
}: {
  readonly pool: PlayerPool;
  readonly userId: string;
  readonly timeZone: string;
  readonly rounds: readonly RoundSummary[];
  /** The rounds the reveal job has opened: only their picks can show. */
  readonly scored: readonly { readonly roundId: string }[];
  readonly roundNumber?: number;
  /** The table's rows, in its order, and the rows after its "Your place" gap. */
  readonly rows: readonly PanelRow[];
  readonly aroundYou: readonly PanelRow[];
  /** The Table page's address with the page of the table, for the arrows' links. */
  readonly href: (roundNumber: number) => Route;
  readonly className?: string;
}) {
  const { db } = database();
  const open = currentOpenRound(rounds);
  const round =
    rounds.find((candidate) => candidate.number === roundNumber) ??
    picksTabRound(rounds, {
      now: new Date(),
      allPicked: open !== undefined && (await hasPickedRound(db, { userId, roundId: open.id })),
    });
  if (round === undefined) return null;

  const ids = [...rows, ...aroundYou].map((row) => row.id);
  const sealed = round.state === 'sealed';
  const revealed = !sealed && scored.some((entry) => entry.roundId === round.id);
  const [roundMatches, logos, ownLogos, picks, board, turnout] = await Promise.all([
    listRoundMatches(db, round.id),
    listPoolLogoVersions(db, pool.poolId),
    listTeamLogoVersions(db),
    // Only picks the reveal job has opened: before that none are read.
    revealed ? listRoundPicks(db, pool.poolId, round.id, ids) : [],
    revealed ? listRoundBoardRowsOf(db, pool.poolId, round.id, ids) : [],
    sealed && round.id === open?.id && countsRound(pool, round.number)
      ? loadRoundTurnout(db, {
          poolId: pool.poolId,
          roundId: round.id,
          // The players in Everyone's EPL are strangers, so it never lists names.
          listUpTo: pool.poolKind === 'competition' ? 0 : NAME_WHO_IS_IN_UP_TO,
        })
      : undefined,
  ]);
  const view = tablePicksView({
    round,
    roundLabel: pool.roundLabel,
    matches: withTeamLogos(roundMatches, pool.poolId, logos, ownLogos),
    rows,
    aroundYou,
    pickStyle: pool.pickStyle,
    you: pool.membershipId,
    timeZone,
    ...(revealed && { revealed: { picks, board } }),
    ...(turnout && { turnout }),
  });

  const index = rounds.indexOf(round);
  const name = (summary: RoundSummary) => `${pool.roundLabel} ${String(summary.number)}`;
  const arrow = (summary: RoundSummary | undefined, direction: 'left' | 'right') =>
    summary === undefined ? (
      <span className={[styles.arrow, styles.arrowOff].join(' ')} aria-hidden="true">
        <Icon name={`chevron-${direction}`} />
      </span>
    ) : (
      <AppLink
        href={href(summary.number)}
        className={[styles.arrow, styles.arrowLink].join(' ')}
        aria-label={name(summary)}
      >
        <Icon name={`chevron-${direction}`} />
      </AppLink>
    );

  return (
    <section
      className={[styles.picksPanel, className].filter(Boolean).join(' ')}
      aria-labelledby="picks-panel"
    >
      <div className={styles.panelHead}>
        <h2 id="picks-panel" className={styles.panelTitle}>
          Picks
        </h2>
        <span className={styles.roundNav}>
          {arrow(rounds[index - 1], 'left')}
          <span className={styles.roundName}>{name(round)}</span>
          {arrow(rounds[index + 1], 'right')}
        </span>
        {round.state === 'live' && <Badge kind="danger">Live</Badge>}
      </div>
      {view.kind === 'grid' ? (
        <>
          <TablePicks
            caption={view.caption}
            matches={view.matches}
            rows={view.rows}
            aroundYou={view.aroundYou}
            sealed={view.sealed}
            {...(view.pickable !== undefined && { pickable: view.pickable })}
          />
          <p className={styles.note}>
            {view.sealed
              ? 'Picks are sealed until kickoff. Each row says whether that player is in.'
              : pool.pickStyle === 'score'
                ? 'Cells show the score picked: green for a right result, brighter for an exact score.'
                : 'Cells show the team picked, green when it’s right. A draw counts as Away.'}
          </p>
        </>
      ) : (
        <p className={styles.panelNote}>{view.text}</p>
      )}
    </section>
  );
}

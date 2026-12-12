import { listPoolCorrections, listRoundMatches, listSeasonRounds } from '@kickoff/db';
import { Badge } from '@kickoff/ui';

import { database } from '../../../../../lib/db.ts';
import { AppLink } from '../../../../../lib/nav.tsx';
import {
  correctionNote,
  correctRoundMatches,
  scoreLine,
  statusLabel,
} from '../../../../../lib/pools/corrections.ts';
import { summariseRounds } from '../../../../../lib/results/view.ts';
import styles from '../manage.module.css';

/**
 * Results on Manage › Matchweek (Penpot `phone / manage-correct-result`, #44): the matches of the
 * latest round past its deadline that have kicked off, as the pool counts them, each with a link
 * to correct it. Nothing when no round has locked yet.
 */
export async function RoundResults({
  poolId,
  seasonId,
  roundLabel,
}: {
  readonly poolId: string;
  readonly seasonId: string;
  readonly roundLabel: string;
}) {
  const { db } = database();
  const now = new Date();
  const round = summariseRounds(await listSeasonRounds(db, seasonId), now).findLast(
    (candidate) => candidate.state !== 'sealed',
  );
  if (!round) return null;

  const played = (await listRoundMatches(db, round.id)).filter((match) => match.kickoffAt <= now);
  if (played.length === 0) return null;
  const corrections = await listPoolCorrections(
    db,
    poolId,
    played.map((match) => match.id),
  );
  const byMatch = new Map(corrections.map((correction) => [correction.matchId, correction]));
  const matches = correctRoundMatches(played, corrections);
  const title = `${roundLabel} ${String(round.number)} results`;

  return (
    <section className={styles.section} aria-label={title}>
      <h2 className={styles.overline}>{title}</h2>
      <ul className={styles.list}>
        {matches.map((match) => {
          const correction = byMatch.get(match.id);
          const score =
            match.result === null
              ? ' v '
              : ` ${scoreLine(match.result.homeScore, match.result.awayScore)} `;
          return (
            <li key={match.id} className={styles.resultRow}>
              <div className={styles.resultText}>
                <p className={styles.resultLine}>
                  <span className={styles.resultStatus}>{statusLabel(match.status)}</span>
                  {`${match.home.shortName}${score}${match.away.shortName}`}
                  {correction ? <Badge kind="warning">Corrected</Badge> : null}
                </p>
                {correction ? <p className={styles.note}>{correctionNote(correction)}</p> : null}
              </div>
              <AppLink
                className={styles.textLink}
                href={`/pools/${poolId}/manage/matchweek/correct/${match.id}`}
                aria-label={`Correct ${match.home.shortName} v ${match.away.shortName}`}
              >
                Correct
              </AppLink>
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>
        Only matches that have kicked off can be corrected. Picks can never be changed.
      </p>
    </section>
  );
}

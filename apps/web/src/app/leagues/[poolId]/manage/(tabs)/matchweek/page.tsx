import { formatKickoff, formatTimeLeft } from '@kickoff/core';
import { findCurrentRound, listRoundProgress } from '@kickoff/db';
import { buttonClassName, EmptyState, Icon, Notice } from '@kickoff/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { env } from '../../../../../../env.ts';
import { requireUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { picksHref } from '../../../../../../lib/pools/current.ts';
import { isPoolFinished } from '../../../../../../lib/pools/finished.ts';
import { groupNudgeUrl, matchweekView } from '../../../../../../lib/pools/matchweek.ts';
import { nextSeasonOffer } from '../../../../../../lib/pools/next-season.ts';
import { loadPool } from '../../../../../../lib/pools/server.ts';
import styles from '../../manage.module.css';
import { startNextSeasonAction } from './actions.ts';
import { NextSeasonCard } from './NextSeasonCard.tsx';
import { StillToPick } from './StillToPick.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Matchweek' };

/**
 * Manage › Matchweek (Penpot `phone / manage-matchweek`): how long until picks lock, who is in,
 * and who still has picks to make, with Remind. Counts only: never what anyone picked.
 *
 * Once the season is over, it's where the admin starts the next one (#413).
 */
export default async function MatchweekPage({
  params,
}: PageProps<'/leagues/[poolId]/manage/matchweek'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  if (pool.role === 'player') notFound();

  const { db } = database();
  const now = new Date();
  if (await isPoolFinished(poolId)) {
    const offer = await nextSeasonOffer(poolId, pool.role === 'admin', now);
    if (offer.kind === 'ready') {
      return (
        <NextSeasonCard
          poolName={pool.poolName}
          seasonName={offer.seasonName}
          players={offer.players}
          fromHomeAway={pool.pickStyle === 'home_away'}
          action={startNextSeasonAction.bind(null, poolId)}
        />
      );
    }
    if (offer.kind === 'started') {
      return (
        <EmptyState
          icon="trophy"
          heading={`${offer.seasonName} has started`}
          body={`${pool.poolName} carries on in a new league for ${offer.seasonName}.`}
          action={
            <Link
              href={`/leagues/${offer.poolId}/manage/matchweek`}
              className={buttonClassName({ kind: 'primary' })}
            >
              Open {offer.seasonName}
            </Link>
          }
        />
      );
    }
    return (
      <EmptyState
        icon="trophy"
        heading="The season is over"
        body={
          pool.role === 'admin'
            ? 'Once the next season’s fixtures are out, you can start it here, with the same players.'
            : 'Once the next season’s fixtures are out, the admin can start it, with the same players.'
        }
      />
    );
  }
  const round = await findCurrentRound(db, pool.seasonId, now);

  if (round?.window.state !== 'open') {
    return (
      <EmptyState
        icon="clock"
        heading="No matchweek open for picks"
        body="Once the next fixtures are out, you’ll see here who has picked and who to remind."
      />
    );
  }

  const { total, players } = await listRoundProgress(db, { poolId, roundId: round.id });
  const view = matchweekView(players, total, user.id);
  const title = `${pool.roundLabel} ${String(round.number)}`;
  const deadline = formatKickoff(round.window.deadline, user.timeZone);
  const whatsApp = groupNudgeUrl({
    roundTitle: title,
    deadline,
    names: view.stillToPick.map((row) => row.name),
    picksUrl: new URL(picksHref, env().appUrl).toString(),
  });

  return (
    <>
      <section className={styles.summary} aria-label={title}>
        <p className={styles.summaryMeta}>{`${title} · picks lock ${deadline}`}</p>
        <p
          className={styles.summaryValue}
        >{`${formatTimeLeft(round.window.deadline, now)} left`}</p>
        <p className={styles.summaryLine}>{view.inLine}</p>
      </section>

      {view.stillToPick.length > 0 ? (
        <>
          <div className={styles.section}>
            <a
              className={buttonClassName({ kind: 'secondary', fullWidth: true })}
              href={whatsApp}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="whatsapp" />
              Remind the group on WhatsApp
            </a>
            <p className={styles.note}>
              Opens WhatsApp with the deadline and who still has to pick, ready to send.
            </p>
          </div>
          <StillToPick poolId={poolId} rows={view.stillToPick} remindable={view.remindable} />
          <p className={styles.note}>
            Email reminders: one per player each matchweek, and none to anyone who turned them off.
            You only see who has picked, never what.
          </p>
        </>
      ) : (
        <Notice kind="info" icon="check">
          Everyone is in for {title}.
        </Notice>
      )}
    </>
  );
}

import { formatKickoff } from '@kickoff/core';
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
import { countsRound } from '../../../../../../lib/pools/start.ts';
import { loadRecap } from '../../../../../../lib/recap/load.ts';
import { DeadlineCard } from '../../../../../_pool/DeadlineCard.tsx';
import styles from '../../manage.module.css';
import { startNextSeasonAction } from './actions.ts';
import { NextSeasonCard } from './NextSeasonCard.tsx';
import { ShareRecap } from './ShareRecap.tsx';
import { StillToPick } from './StillToPick.tsx';

import type { CurrentUser } from '../../../../../../lib/auth/session.ts';
import type { PlayerPool } from '@kickoff/db';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Matchweek' };

/**
 * Manage › Matchweek (Penpot `phone / manage-matchweek`): how long until picks lock, who is in,
 * and who still has picks to make, with Remind. Counts only: never what anyone picked.
 *
 * Once the season is over, it's where the admin starts the next one (#413).
 *
 * On top, from the end of a matchweek until the next one locks, is its recap to share (#599).
 */
export default async function MatchweekPage({
  params,
}: PageProps<'/leagues/[poolId]/manage/matchweek'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  if (pool.role === 'player') notFound();

  const { db } = database();
  const now = new Date();
  const recap = await loadRecap(db, pool, now);
  return (
    <>
      {recap && <ShareRecap picture={recap} />}
      <CurrentMatchweek pool={pool} user={user} now={now} />
    </>
  );
}

/** The open matchweek and who is in, or what comes next when there is none. */
async function CurrentMatchweek({
  pool,
  user,
  now,
}: {
  readonly pool: PlayerPool;
  readonly user: CurrentUser;
  readonly now: Date;
}) {
  const { db } = database();
  const { poolId } = pool;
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

  // The league starts later: players can't pick its first round yet, so nobody is missing (#653).
  if (!countsRound(pool, round.number)) {
    const first = await findCurrentRound(db, pool.seasonId, now, pool.startsFromRound ?? 1);
    if (first?.window.state !== 'open') {
      return (
        <EmptyState
          icon="clock"
          heading="This league hasn’t started"
          body={`It counts from ${pool.roundLabel} ${String(pool.startsFromRound)}. Once those fixtures are out, you’ll see here when picks lock.`}
        />
      );
    }
    const firstTitle = `${pool.roundLabel} ${String(first.number)}`;
    return (
      <DeadlineCard
        label={firstTitle}
        meta={`${firstTitle} · picks lock ${formatKickoff(first.window.deadline, user.timeZone)}`}
        deadline={first.window.deadline.toISOString()}
        renderedAt={now.toISOString()}
        line={`This league starts with ${firstTitle}. You’ll see who has picked once it’s next.`}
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
      <DeadlineCard
        label={title}
        meta={`${title} · picks lock ${deadline}`}
        deadline={round.window.deadline.toISOString()}
        renderedAt={now.toISOString()}
        line={view.inLine}
      />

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

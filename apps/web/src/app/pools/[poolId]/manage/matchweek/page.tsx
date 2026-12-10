import { formatKickoff, formatTimeLeft } from '@kickoff/core';
import { findCurrentRound, listRoundProgress } from '@kickoff/db';
import { EmptyState, Notice } from '@kickoff/ui';
import { notFound } from 'next/navigation';

import { env } from '../../../../../env.ts';
import { requireUser } from '../../../../../lib/auth/server.ts';
import { database } from '../../../../../lib/db.ts';
import { poolHref } from '../../../../../lib/pools/current.ts';
import { groupNudgeUrl, matchweekView } from '../../../../../lib/pools/matchweek.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';
import styles from '../manage.module.css';
import { ManageShell } from '../ManageShell.tsx';
import { StillToPick } from './StillToPick.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Matchweek' };

/**
 * Manage › Matchweek (Penpot `phone / manage-matchweek`): how long until picks lock, who is in,
 * and who still has picks to make, with Remind. Counts only: never what anyone picked.
 */
export default async function MatchweekPage({
  params,
}: PageProps<'/pools/[poolId]/manage/matchweek'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const loaded = await loadPool(user.id, poolId);
  const { pool } = loaded;
  if (pool.role === 'player') notFound();

  const { db } = database();
  const now = new Date();
  const round = await findCurrentRound(db, pool.seasonId, now);

  if (round?.window.state !== 'open') {
    return (
      <ManageShell user={user} {...loaded} active="matchweek">
        <EmptyState
          icon="clock"
          heading="No matchweek open for picks"
          body="Once the next fixtures are out, you’ll see here who has picked and who to remind."
        />
      </ManageShell>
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
    picksUrl: new URL(poolHref(poolId), env().appUrl).toString(),
  });

  return (
    <ManageShell user={user} {...loaded} active="matchweek">
      <section className={styles.summary} aria-label={title}>
        <p className={styles.summaryMeta}>{`${title} · picks lock ${deadline}`}</p>
        <p
          className={styles.summaryValue}
        >{`${formatTimeLeft(round.window.deadline, now)} left`}</p>
        <p className={styles.summaryLine}>{view.inLine}</p>
      </section>

      {view.stillToPick.length > 0 ? (
        <StillToPick poolId={poolId} rows={view.stillToPick} remindable={view.remindable} />
      ) : (
        <Notice kind="info" icon="check">
          Everyone is in for {title}.
        </Notice>
      )}

      <div className={styles.section}>
        <p className={styles.note}>
          Reminders go by email, one per player each matchweek, and skip anyone who turned them off.
          You only see who has picked, never what.
        </p>
        <a className={styles.textLink} href={whatsApp} target="_blank" rel="noopener noreferrer">
          Message the group on WhatsApp
        </a>
      </div>
    </ManageShell>
  );
}

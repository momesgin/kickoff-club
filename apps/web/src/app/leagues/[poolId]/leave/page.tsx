import { isSeasonFinished, listPoolMembers } from '@kickoff/db';
import { buttonClassName } from '@kickoff/ui';
import Link from 'next/link';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { SubPageHeader } from '../../../_pool/SubPageHeader.tsx';
import { leavePoolAction } from './actions.ts';
import styles from './leave.module.css';
import { LeaveForm } from './LeaveForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Leave league' };

/**
 * Leave pool (#438), from the menu on Your pools and from the new-season email. The admin can't
 * leave: they hand the pool to someone else on Members first, or delete it. Nobody can leave a
 * league that Kickoff Club runs, like EPL, until its season ends (#450).
 */
export default async function LeavePoolPage({ params }: PageProps<'/leagues/[poolId]/leave'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);

  const { db } = database();
  let content;
  if (pool.poolKind === 'competition' && !(await isSeasonFinished(db, pool.seasonId))) {
    content = (
      <div className={styles.form}>
        <div className={styles.prose}>
          <p>You can’t leave {pool.poolName} until the season ends.</p>
          <p>Kickoff Club runs it for everyone, so your place stays until the last matchweek.</p>
        </div>
        <Link href="/leagues" className={buttonClassName({ kind: 'primary', fullWidth: true })}>
          Back to Your leagues
        </Link>
      </div>
    );
  } else if (pool.role === 'admin') {
    content = (
      <div className={styles.form}>
        <div className={styles.prose}>
          <p>You run {pool.poolName}, so you can’t leave it.</p>
          <p>
            Make someone else the admin on Members first, then leave. Or delete the league in
            Settings.
          </p>
        </div>
        <Link
          href={`/leagues/${pool.poolId}/manage/members`}
          className={buttonClassName({ kind: 'primary', fullWidth: true })}
        >
          Go to Members
        </Link>
      </div>
    );
  } else {
    const members = await listPoolMembers(db, pool.poolId);
    const points =
      members.find((member) => member.membershipId === pool.membershipId)?.totalPoints ?? 0;
    content = (
      <LeaveForm
        poolName={pool.poolName}
        points={points}
        action={leavePoolAction.bind(null, pool.poolId)}
      />
    );
  }

  return (
    <div className={styles.screen}>
      <SubPageHeader
        user={{ name: user.name }}
        title="Leave league"
        backHref="/leagues"
        backLabel="Back to Your leagues"
        active="leagues"
      />
      <main className={styles.main}>{content}</main>
    </div>
  );
}

import { listPoolMembers } from '@kickoff/db';
import { AppHeader, buttonClassName } from '@kickoff/ui';
import Link from 'next/link';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { AppLink } from '../../../../lib/nav.tsx';
import { loadPool } from '../../../../lib/pools/server.ts';
import { leavePoolAction } from './actions.ts';
import styles from './leave.module.css';
import { LeaveForm } from './LeaveForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Leave league' };

/**
 * Leave pool (#438), from the menu on Your pools and from the new-season email. The admin can't
 * leave: they hand the pool to someone else on Members first, or delete it.
 */
export default async function LeavePoolPage({ params }: PageProps<'/leagues/[poolId]/leave'>) {
  const [{ poolId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);

  let content;
  if (pool.role === 'admin') {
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
    const members = await listPoolMembers(database().db, pool.poolId);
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
      <AppHeader
        variant="back"
        title="Leave league"
        backHref="/leagues"
        backLabel="Back to Your leagues"
        linkAs={AppLink}
      />
      <main className={styles.main}>{content}</main>
    </div>
  );
}

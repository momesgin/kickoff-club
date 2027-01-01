import { findInviteCode } from '@kickoff/db';
import { buttonClassName, Notice } from '@kickoff/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { requireUser } from '../../../../lib/auth/server.ts';
import { database } from '../../../../lib/db.ts';
import { poolHref } from '../../../../lib/pools/current.ts';
import { isPoolFinished } from '../../../../lib/pools/finished.ts';
import { loadPool } from '../../../../lib/pools/server.ts';
import { SubPageHeader } from '../../../_pool/SubPageHeader.tsx';
import styles from './invite.module.css';
import { InviteContent } from './InviteContent.tsx';

import type { Metadata, Route } from 'next';

export const metadata: Metadata = { title: 'Invite players' };

/**
 * Invite players (the invite part of Penpot `phone / create-4` and the requests of
 * `phone / manage-members`): the pool's link to share, and the people waiting for approval.
 * Admins and co-admins only; to everyone else the page doesn't exist. Right after Create a pool
 * (`?created`) it ends with Done, which opens the new pool. Once the season is over the pool takes
 * no new players, so the page only says so (#412). On wide screens Members opens the same content as
 * a popup instead (#708).
 */
export default async function InvitePage({
  params,
  searchParams,
}: PageProps<'/leagues/[poolId]/invite'>) {
  const [{ poolId }, { created }, user] = await Promise.all([params, searchParams, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  if (pool.role === 'player') notFound();

  const { db } = database();
  const [code, finished] = await Promise.all([
    findInviteCode(db, pool.poolId),
    isPoolFinished(pool.poolId),
  ]);
  if (code === undefined) notFound();

  return (
    <div className={styles.screen}>
      <SubPageHeader
        user={{ name: user.name }}
        title="Invite players"
        backHref={`/leagues/${pool.poolId}/manage/members` as Route}
        backLabel="Back to Members"
        active="leagues"
      />
      <main className={styles.main}>
        {finished ? (
          <Notice kind="info">This league’s season is over, so it can’t take new players.</Notice>
        ) : (
          <>
            <InviteContent poolId={pool.poolId} poolName={pool.poolName} />
            <p className={styles.note}>
              Join requests wait in{' '}
              <Link href={`/leagues/${pool.poolId}/manage/members`} className={styles.textLink}>
                Manage › Members
              </Link>
              .
            </p>
          </>
        )}

        {created !== undefined && (
          <Link
            href={poolHref(pool.poolId)}
            className={buttonClassName({ kind: 'primary', fullWidth: true })}
          >
            Done
          </Link>
        )}
      </main>
    </div>
  );
}

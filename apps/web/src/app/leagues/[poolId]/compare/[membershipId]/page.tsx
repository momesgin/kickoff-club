import { notFound } from 'next/navigation';

import { requireUser } from '../../../../../lib/auth/server.ts';
import { loadCompareView } from '../../../../../lib/compare/load.ts';
import { poolHref } from '../../../../../lib/pools/current.ts';
import { loadPool } from '../../../../../lib/pools/server.ts';
import { SubPageHeader } from '../../../../_pool/SubPageHeader.tsx';
import styles from './compare.module.css';
import { CompareContent } from './CompareContent.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'You and another player' };

/**
 * You against another player of the league (#597), from their name in the table: matchweeks won
 * by each of you, your numbers side by side, and the latest matchweek's matches where you picked
 * differently. Only matchweeks past their deadline that count for both of you are in it. On wide
 * screens the table opens the same content as a popup instead (#709).
 */
export default async function ComparePage({
  params,
}: PageProps<'/leagues/[poolId]/compare/[membershipId]'>) {
  const [{ poolId, membershipId }, user] = await Promise.all([params, requireUser()]);
  const { pool } = await loadPool(user.id, poolId);
  const view = await loadCompareView(user, pool, membershipId);
  if (!view) notFound();

  return (
    <div className={styles.screen}>
      <SubPageHeader
        user={{ name: user.name }}
        title={`You and ${view.theirName}`}
        backHref={poolHref(pool.poolId, 'table')}
        backLabel={`Back to ${pool.poolName}`}
        active="leagues"
      />
      <main className={styles.main}>
        <CompareContent view={view} />
      </main>
    </div>
  );
}

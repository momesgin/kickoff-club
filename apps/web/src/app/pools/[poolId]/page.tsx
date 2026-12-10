import { redirect } from 'next/navigation';

import { poolHref } from '../../../lib/pools/current.ts';

/** A pool opens on My picks. */
export default async function PoolPage({ params }: PageProps<'/pools/[poolId]'>) {
  const { poolId } = await params;
  redirect(poolHref(poolId));
}

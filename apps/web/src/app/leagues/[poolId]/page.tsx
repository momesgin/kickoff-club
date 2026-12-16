import { redirect } from 'next/navigation';

import { poolHref } from '../../../lib/pools/current.ts';

/** A league opens on its table (#446). */
export default async function PoolPage({ params }: PageProps<'/leagues/[poolId]'>) {
  const { poolId } = await params;
  redirect(poolHref(poolId));
}

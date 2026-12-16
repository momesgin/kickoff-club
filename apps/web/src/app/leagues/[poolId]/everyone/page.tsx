import { parsePage } from '../../../../lib/paging.ts';
import { EveryoneScreen } from './EveryoneScreen.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Everyone’s picks' };

export default async function EveryonesPicksPage({
  params,
  searchParams,
}: PageProps<'/leagues/[poolId]/everyone'>) {
  const { poolId } = await params;
  const page = parsePage((await searchParams).page);
  return <EveryoneScreen poolId={poolId} {...(page !== undefined && { page })} />;
}

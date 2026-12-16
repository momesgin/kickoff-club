import { EveryoneScreen } from './EveryoneScreen.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Everyone’s picks' };

export default async function EveryonesPicksPage({
  params,
}: PageProps<'/leagues/[poolId]/everyone'>) {
  const { poolId } = await params;
  return <EveryoneScreen poolId={poolId} />;
}

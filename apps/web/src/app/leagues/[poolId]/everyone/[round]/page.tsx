import { notFound } from 'next/navigation';

import { EveryoneScreen } from '../EveryoneScreen.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Everyone’s picks' };

export default async function RoundEveryonesPicksPage({
  params,
}: PageProps<'/leagues/[poolId]/everyone/[round]'>) {
  const { poolId, round } = await params;
  // Only plain round numbers: "14", never "014" or "1e1".
  if (!/^[1-9]\d{0,2}$/.test(round)) notFound();
  return <EveryoneScreen poolId={poolId} roundNumber={Number(round)} />;
}

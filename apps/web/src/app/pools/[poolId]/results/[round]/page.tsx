import { notFound } from 'next/navigation';

import { ResultsScreen } from '../ResultsScreen.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Results' };

export default async function RoundResultsPage({
  params,
}: PageProps<'/pools/[poolId]/results/[round]'>) {
  const { poolId, round } = await params;
  // Only plain round numbers: "14", never "014" or "1e1".
  if (!/^[1-9]\d{0,2}$/.test(round)) notFound();
  return <ResultsScreen poolId={poolId} roundNumber={Number(round)} />;
}

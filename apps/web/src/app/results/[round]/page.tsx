import { notFound } from 'next/navigation';

import { ResultsScreen } from '../ResultsScreen.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Results' };

export default async function RoundResultsPage({ params }: PageProps<'/results/[round]'>) {
  const { round } = await params;
  // Only plain round numbers: "14", never "014" or "1e1".
  if (!/^[1-9]\d{0,2}$/.test(round)) notFound();
  return <ResultsScreen roundNumber={Number(round)} />;
}

import { ResultsScreen } from './ResultsScreen.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Results' };

export default async function ResultsPage({ params }: PageProps<'/pools/[poolId]/results'>) {
  const { poolId } = await params;
  return <ResultsScreen poolId={poolId} />;
}

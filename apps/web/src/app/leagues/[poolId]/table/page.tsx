import { parsePage } from '../../../../lib/paging.ts';
import { TableScreen } from './TableScreen.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Season table' };

/** A league's season table, with a round's picks beside it on wide screens (#723). */
export default async function TablePage({
  params,
  searchParams,
}: PageProps<'/leagues/[poolId]/table'>) {
  const [{ poolId }, query] = await Promise.all([params, searchParams]);
  const page = parsePage(query.page);
  const roundNumber = parsePage(query.round);
  return (
    <TableScreen
      poolId={poolId}
      {...(page !== undefined && { page })}
      {...(roundNumber !== undefined && { roundNumber })}
    />
  );
}

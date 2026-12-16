import { redirect } from 'next/navigation';

import { resultsHref } from '../../../../../lib/pools/current.ts';

/** A round's results used to be per league. They are one page for every league now (#446). */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/leagues/[poolId]/results/[round]'>,
): Promise<never> {
  const { round } = await params;
  // Only plain round numbers carry over, so the redirect can't be steered anywhere else.
  redirect(/^[1-9]\d{0,2}$/.test(round) ? resultsHref(Number(round)) : resultsHref());
}

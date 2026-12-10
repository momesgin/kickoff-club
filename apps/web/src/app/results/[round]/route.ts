import { redirectToLastPool } from '../../../lib/pools/server.ts';

/** Old link to a round without a pool (emails sent before pools had their own URLs). */
export async function GET(
  _request: Request,
  { params }: RouteContext<'/results/[round]'>,
): Promise<never> {
  const { round } = await params;
  // Only plain round numbers carry over, so the redirect can't be steered anywhere else.
  return redirectToLastPool('results', /^[1-9]\d{0,2}$/.test(round) ? `/${round}` : '');
}

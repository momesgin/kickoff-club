import { redirect } from 'next/navigation';

import { resultsHref } from '../../../../lib/pools/current.ts';

/** Results used to be one page per league. It is one page for every league now (#446). */
export const GET = (): never => redirect(resultsHref());

import { redirect } from 'next/navigation';

import { picksHref } from '../../../../lib/pools/current.ts';

/** My picks used to be one page per league. It is one page for every league now (#446). */
export const GET = (): never => redirect(picksHref);

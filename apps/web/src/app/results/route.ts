import { redirectToLastPool } from '../../lib/pools/server.ts';

/** Old link without a pool (emails sent before pools had their own URLs): on to the last pool. */
export const GET = (): Promise<never> => redirectToLastPool('results');

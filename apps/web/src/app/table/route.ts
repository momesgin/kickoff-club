import { redirect } from 'next/navigation';

/**
 * Old link without a pool (emails sent before pools had their own URLs). Every table belongs to a
 * league, so on to Leagues (#446).
 */
export const GET = (): never => redirect('/leagues');

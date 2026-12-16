import { redirect } from 'next/navigation';

/** Manage opens on Matchweek. A route handler, so the redirect is a real HTTP one. */
export async function GET(_request: Request, { params }: RouteContext<'/leagues/[poolId]/manage'>) {
  const { poolId } = await params;
  redirect(`/leagues/${poolId}/manage/matchweek`);
}

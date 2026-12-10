import { QUICKNET } from '@kickoff/core';

import { env } from '../../../../env.ts';
import { database } from '../../../../lib/db.ts';
import { revealAndScore, revealTimelock } from '../../../../lib/reveal/index.ts';
import { hasJobSecret } from '../../../../lib/security/job-secret.ts';

/**
 * Locks rounds at their deadline, opens their sealed picks and brings every pool's table up to
 * date. Called by the scheduled GitHub workflows while matches are on
 * (`.github/workflows/live-scores.yml`) and after a fixtures sync that changed something
 * (`.github/workflows/fixtures.yml`), which hold the same `JOBS_SECRET`.
 */
export async function POST(request: Request): Promise<Response> {
  const { JOBS_SECRET } = env();
  // Not found rather than unauthorized, so the endpoint doesn't advertise itself.
  if (!hasJobSecret(request, JOBS_SECRET)) return new Response(null, { status: 404 });

  const result = await revealAndScore({
    db: database().db,
    timelock: revealTimelock(),
    chain: QUICKNET,
    now: new Date(),
  });
  return Response.json(result, { status: result.failed > 0 ? 500 : 200 });
}

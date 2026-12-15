import { QUICKNET } from '@kickoff/core';

import { env } from '../../../../env.ts';
import { database } from '../../../../lib/db.ts';
import { emailSender } from '../../../../lib/email.ts';
import { sendRevealEmails } from '../../../../lib/reveal/emails.ts';
import { revealAndScore, revealTimelock } from '../../../../lib/reveal/index.ts';
import { sendSeasonEndEmails } from '../../../../lib/season-end/emails.ts';
import { hasJobSecret } from '../../../../lib/security/job-secret.ts';

/**
 * Locks rounds at their deadline, opens their sealed picks, brings every pool's table up to date
 * and emails players once a round's picks are open, and once their pool's season is over. Called
 * by the scheduled GitHub workflows while matches are on (`.github/workflows/live-scores.yml`) and
 * after a fixtures sync that changed something (`.github/workflows/fixtures.yml`), which hold the
 * same `JOBS_SECRET`.
 */
export async function POST(request: Request): Promise<Response> {
  const { JOBS_SECRET, appUrl } = env();
  // Not found rather than unauthorized, so the endpoint doesn't advertise itself.
  if (!hasJobSecret(request, JOBS_SECRET)) return new Response(null, { status: 404 });

  const { db } = database();
  const now = new Date();
  const result = await revealAndScore({ db, timelock: revealTimelock(), chain: QUICKNET, now });
  // Only rounds whose picks have all opened get an email, so this can follow straight on.
  const emails = await sendRevealEmails({ db, email: emailSender(), appUrl, now });
  // The last round's table is written above, so the season's recap is ready by now.
  const seasonEndEmails = await sendSeasonEndEmails({ db, email: emailSender(), appUrl, now });
  const failed = result.failed > 0 || emails.failed > 0 || seasonEndEmails.failed > 0;
  return Response.json({ ...result, emails, seasonEndEmails }, { status: failed ? 500 : 200 });
}

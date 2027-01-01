import { env } from '../../../../env.ts';
import { database } from '../../../../lib/db.ts';
import { emailSender } from '../../../../lib/email.ts';
import { sendDeadlineReminders } from '../../../../lib/reminders/send.ts';
import { hasJobSecret } from '../../../../lib/security/job-secret.ts';

/**
 * Sends the deadline reminders that are due. Called every hour by the Cloudflare timer
 * (`infra/reminders-timer`) with `REMINDERS_SECRET`, and by the scheduled GitHub workflow
 * `.github/workflows/reminders.yml` with `JOBS_SECRET`, as a backup.
 */
export async function POST(request: Request): Promise<Response> {
  const { JOBS_SECRET, REMINDERS_SECRET, appUrl } = env();
  // Not found rather than unauthorized, so the endpoint doesn't advertise itself.
  if (!hasJobSecret(request, JOBS_SECRET) && !hasJobSecret(request, REMINDERS_SECRET)) {
    return new Response(null, { status: 404 });
  }

  const result = await sendDeadlineReminders({
    db: database().db,
    email: emailSender(),
    appUrl,
    now: new Date(),
  });
  return Response.json(result, { status: result.failed > 0 ? 500 : 200 });
}

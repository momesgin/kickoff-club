import { env } from '../../../../env.ts';
import { database } from '../../../../lib/db.ts';
import { emailSender } from '../../../../lib/email.ts';
import { sendDeadlineReminders } from '../../../../lib/reminders/send.ts';
import { hasJobSecret } from '../../../../lib/security/job-secret.ts';

/**
 * Sends the deadline reminders that are due. Called every 15 minutes by the scheduled GitHub
 * workflow `.github/workflows/reminders.yml`, which holds the same `JOBS_SECRET`.
 */
export async function POST(request: Request): Promise<Response> {
  const { JOBS_SECRET, appUrl } = env();
  // Not found rather than unauthorized, so the endpoint doesn't advertise itself.
  if (!hasJobSecret(request, JOBS_SECRET)) return new Response(null, { status: 404 });

  const result = await sendDeadlineReminders({
    db: database().db,
    email: emailSender(),
    appUrl,
    now: new Date(),
  });
  return Response.json(result, { status: result.failed > 0 ? 500 : 200 });
}

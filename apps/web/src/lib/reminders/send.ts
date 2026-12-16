import { formatKickoff, reminderDue, reminderTimeLeft } from '@kickoff/core';
import { claimReminder, listReminderCandidates, releaseReminder } from '@kickoff/db';
import { deadlineReminderEmail, describeEmailError } from '@kickoff/email';

import type { Database } from '@kickoff/db';
import type { EmailSender } from '@kickoff/email';

export interface ReminderRun {
  readonly sent: number;
  readonly failed: number;
}

/**
 * Sends every deadline reminder that is due (#33). Safe to run as often as wanted: each player
 * gets at most one per round, however many leagues they are in (#448), because a reminder is
 * recorded (claimed) before it is sent. If the email fails, the claim is given back so the next
 * run tries again.
 */
export const sendDeadlineReminders = async ({
  db,
  email,
  appUrl,
  now,
}: {
  readonly db: Database;
  readonly email: EmailSender;
  readonly appUrl: string;
  readonly now: Date;
}): Promise<ReminderRun> => {
  const due = (await listReminderCandidates(db, now)).filter((candidate) =>
    reminderDue(
      candidate.reminder,
      candidate.deadline,
      now,
      candidate.reminderTime === null
        ? undefined
        : { time: candidate.reminderTime, timeZone: candidate.timeZone },
    ),
  );

  let sent = 0;
  let failed = 0;
  for (const candidate of due) {
    const claim = { userId: candidate.userId, roundId: candidate.roundId, now };
    if (!(await claimReminder(db, claim))) continue;
    try {
      await email.send(
        await deadlineReminderEmail({
          to: candidate.email,
          leagueNames: candidate.leagueNames,
          roundTitle: candidate.roundTitle,
          deadline: formatKickoff(candidate.deadline, candidate.timeZone).replace(', ', ' · '),
          timeLeft: reminderTimeLeft(candidate.deadline, now),
          missing: candidate.missing,
          total: candidate.total,
          // My picks in the league the player opened last: the picks are the same in all of them.
          picksUrl: new URL('/picks', appUrl).toString(),
          settingsUrl: new URL('/profile', appUrl).toString(),
        }),
      );
      sent += 1;
    } catch (error) {
      await releaseReminder(db, claim);
      failed += 1;
      // The error's name only: messages from email providers can echo the address.
      console.error('Deadline reminder failed to send', describeEmailError(error));
    }
  }
  return { sent, failed };
};

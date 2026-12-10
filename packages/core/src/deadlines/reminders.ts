/** When a player wants the deadline reminder: never, a day before, or two hours before. */
export type ReminderTiming = 'off' | 'day_before' | 'two_hours';

const HOUR = 60 * 60 * 1000;

/** How long before the deadline each reminder opens. */
export const REMINDER_LEAD: Readonly<Record<Exclude<ReminderTiming, 'off'>, number>> = {
  day_before: 24 * HOUR,
  two_hours: 2 * HOUR,
};

/**
 * Whether a reminder is due at `now`: from its lead time before the deadline until the deadline.
 * The job runs every few minutes and can start late (GitHub delays scheduled runs when busy), so a
 * window rather than an exact moment: a late run still reminds in time, and "at most once" is the
 * caller's job (it records each reminder it sends).
 */
export function reminderDue(timing: ReminderTiming, deadline: Date, now: Date): boolean {
  if (timing === 'off') return false;
  const left = deadline.getTime() - now.getTime();
  return left > 0 && left <= REMINDER_LEAD[timing];
}

/**
 * How long until the deadline, in words for an email subject: "1 day", "5 hours", "1 hour",
 * "40 minutes". Rounded to the nearest unit, since the email may be read a little later anyway.
 */
export function reminderTimeLeft(deadline: Date, now: Date): string {
  const minutes = Math.max(1, Math.round((deadline.getTime() - now.getTime()) / 60_000));
  if (minutes < 60) return `${String(minutes)} ${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = Math.round(minutes / 60);
  if (hours >= 22) return '1 day';
  return `${String(hours)} ${hours === 1 ? 'hour' : 'hours'}`;
}

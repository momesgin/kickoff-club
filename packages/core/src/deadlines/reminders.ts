/**
 * When a player wants the deadline reminder: never, a day before, two hours before, or at a time
 * of day they choose (#146).
 */
export type ReminderTiming = 'off' | 'day_before' | 'two_hours' | 'custom';

/** A time of day as "HH:MM", 24-hour, e.g. "18:00". */
export const REMINDER_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

const HOUR = 60 * 60 * 1000;

/** How long before the deadline each reminder opens. */
export const REMINDER_LEAD: Readonly<Record<'day_before' | 'two_hours', number>> = {
  day_before: 24 * HOUR,
  two_hours: 2 * HOUR,
};

/** The player's own time for a custom reminder, read in their time zone. */
export interface CustomReminder {
  /** "HH:MM", 24-hour. */
  readonly time: string;
  /** IANA zone, e.g. "Europe/London". */
  readonly timeZone: string;
}

const offsetFormatters = new Map<string, Intl.DateTimeFormat>();

/** The zone's offset from UTC at `at`, in milliseconds (positive east of Greenwich). */
const zoneOffset = (at: number, timeZone: string): number => {
  let formatter = offsetFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    offsetFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(new Date(at));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const local = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
  return local - (at - (at % 1000));
};

/** The moment when the clock in `timeZone` shows this date and time. */
const zonedMoment = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): number => {
  const wall = Date.UTC(year, month, day, hour, minute);
  // Twice, so a daylight saving change between the guess and the answer is taken into account.
  const first = wall - zoneOffset(wall, timeZone);
  return wall - zoneOffset(first, timeZone);
};

const startOfHour = (at: number) => new Date(at - (at % HOUR));

/**
 * The last moment before the deadline when the player's clock shows their chosen time. For a
 * Saturday 12:30 deadline, 18:00 is Friday 18:00 and 09:00 is Saturday 09:00.
 *
 * Goes back to the start of the UTC hour, because the job runs once an hour, just after it starts:
 * waiting for the next run could miss the deadline (#728). Players choose whole hours, so this
 * only moves an older choice like 12:15, or a zone half an hour off like India.
 */
export function customReminderAt(deadline: Date, { time, timeZone }: CustomReminder): Date | null {
  if (!REMINDER_TIME_PATTERN.test(time)) return null;
  const [hour, minute] = time.split(':').map(Number) as [number, number];
  const local = new Date(deadline.getTime() + zoneOffset(deadline.getTime(), timeZone));
  const sameDay = zonedMoment(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
    hour,
    minute,
    timeZone,
  );
  if (sameDay < deadline.getTime()) return startOfHour(sameDay);
  return startOfHour(
    zonedMoment(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate() - 1,
      hour,
      minute,
      timeZone,
    ),
  );
}

/**
 * Whether a reminder is due at `now`: from its lead time (or the player's own time) before the
 * deadline until the deadline. The job runs every few minutes and can start late (GitHub delays
 * scheduled runs when busy), so a window rather than an exact moment: a late run still reminds in
 * time, and "at most once" is the caller's job (it records each reminder it sends).
 */
export function reminderDue(
  timing: ReminderTiming,
  deadline: Date,
  now: Date,
  custom?: CustomReminder,
): boolean {
  if (timing === 'off') return false;
  const left = deadline.getTime() - now.getTime();
  if (left <= 0) return false;
  if (timing === 'custom') {
    const at = custom ? customReminderAt(deadline, custom) : null;
    return at !== null && now.getTime() >= at.getTime();
  }
  return left <= REMINDER_LEAD[timing];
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

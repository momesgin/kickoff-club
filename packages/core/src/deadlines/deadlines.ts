import type { MatchStatus } from '../scoring/types.ts';

/** One match of a round, as the deadline needs it. `kickoffAt` is an instant (UTC underneath). */
export interface ScheduledMatch {
  readonly kickoffAt: Date;
  readonly status: MatchStatus;
}

/**
 * Whether players can still pick a round.
 *
 * - `open`: picks can be made or changed until `deadline`.
 * - `locked`: the deadline has passed; picks are sealed and will be revealed.
 * - `empty`: no match in the round has a kickoff to lock at (no matches yet, or every one
 *   postponed or cancelled), so there is nothing to pick.
 */
export type RoundWindow =
  | { readonly state: 'open'; readonly deadline: Date }
  | { readonly state: 'locked'; readonly deadline: Date }
  | { readonly state: 'empty' };

// Postponed matches have no real kickoff until they are rescheduled (the feed sets them back to
// scheduled with the new time), and cancelled ones never kick off.
const SETS_DEADLINE: ReadonlySet<MatchStatus> = new Set(['scheduled', 'live', 'finished']);

/**
 * The pick deadline of a round: the first kickoff among matches that will actually be played at
 * their kickoff time. Null when there is none.
 *
 * A postponed match keeps its round and its picks; it doesn't hold the deadline. Once rescheduled,
 * it counts again with its new kickoff, so a match moved earlier brings the deadline forward.
 */
export function roundDeadline(matches: Iterable<ScheduledMatch>): Date | null {
  let first: number | null = null;
  for (const match of matches) {
    const time = instant(match.kickoffAt);
    if (SETS_DEADLINE.has(match.status) && (first === null || time < first)) first = time;
  }
  return first === null ? null : new Date(first);
}

/**
 * Where a round stands at `now`.
 *
 * @param lockedAt when the round locked, if it already has (the reveal job records it). A locked
 *   round stays locked even if its first match is later postponed or abandoned, which would
 *   otherwise move the deadline later and reopen picks that are already revealed.
 */
export function roundWindow(
  matches: Iterable<ScheduledMatch>,
  now: Date,
  lockedAt: Date | null = null,
): RoundWindow {
  if (lockedAt !== null) return { state: 'locked', deadline: new Date(instant(lockedAt)) };
  const deadline = roundDeadline(matches);
  if (deadline === null) return { state: 'empty' };
  return instant(now) < deadline.getTime()
    ? { state: 'open', deadline }
    : { state: 'locked', deadline };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Time left until `deadline`, short enough for the submit bar: "1d 16h", "2h 5m", "12m",
 * "under a minute". Rounds down, so it never promises more time than there is. Days are 24 hours
 * of real time, so a daylight saving change in between doesn't shift it.
 */
export function formatTimeLeft(deadline: Date, now: Date): string {
  const left = instant(deadline) - instant(now);
  if (left < MINUTE) return 'under a minute';
  const days = Math.floor(left / DAY);
  const hours = Math.floor((left % DAY) / HOUR);
  const minutes = Math.floor((left % HOUR) / MINUTE);
  if (days > 0) return `${String(days)}d ${String(hours)}h`;
  if (hours > 0) return `${String(hours)}h ${String(minutes)}m`;
  return `${String(minutes)}m`;
}

// The app is English only for now; British English gives the 24-hour "Sat 13 Dec, 12:30" the
// designs use. The time zone is each player's own.
const LOCALE = 'en-GB';

const formatters = new Map<string, Intl.DateTimeFormat>();

function partsIn(at: Date, timeZone: string): Record<'weekday' | 'day' | 'month' | 'time', string> {
  let formatter = formatters.get(timeZone);
  if (formatter === undefined) {
    // Throws a RangeError for an unknown time zone.
    formatter = new Intl.DateTimeFormat(LOCALE, {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, formatter);
  }
  const parts = new Map(
    formatter.formatToParts(new Date(instant(at))).map((p) => [p.type, p.value]),
  );
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? '';
  return {
    weekday: part('weekday'),
    day: part('day'),
    month: part('month'),
    time: `${part('hour')}:${part('minute')}`,
  };
}

/** A kickoff or deadline in the player's time zone: "Sat 13 Dec, 12:30". */
export function formatKickoff(at: Date, timeZone: string): string {
  const { weekday, day, month, time } = partsIn(at, timeZone);
  return `${weekday} ${day} ${month}, ${time}`;
}

/**
 * The submit bar's deadline line, in the player's time zone: "Locks in 1d 16h" while open,
 * "Locked at 12:30 Sat" after. Null for an empty round, which has no deadline to show.
 */
export function deadlineLabel(window: RoundWindow, now: Date, timeZone: string): string | null {
  if (window.state === 'empty') return null;
  if (window.state === 'open') return `Locks in ${formatTimeLeft(window.deadline, now)}`;
  const { weekday, time } = partsIn(window.deadline, timeZone);
  return `Locked at ${time} ${weekday}`;
}

/** The time in milliseconds, refusing an invalid Date rather than letting NaN compare false. */
function instant(at: Date): number {
  const time = at.getTime();
  if (Number.isNaN(time)) throw new RangeError('Expected a valid date.');
  return time;
}

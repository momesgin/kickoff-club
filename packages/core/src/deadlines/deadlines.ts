import type { MatchStatus } from '../scoring/types.ts';

/** One match of a round, as the deadline needs it. `kickoffAt` is an instant (UTC underneath). */
export interface ScheduledMatch {
  readonly kickoffAt: Date;
  readonly status: MatchStatus;
}

/** What the database keeps about a round's deadline. Both are null for a round nobody picked yet. */
export interface RoundRecord {
  /** When the round locked, once the reveal job has recorded it. */
  readonly lockedAt: Date | null;
  /**
   * The earliest deadline a saved pick is sealed to (#641). The round closes by then whatever
   * happens to its matches, because from then on those picks can be opened.
   */
  readonly closesBy: Date | null;
}

/**
 * Whether players can still pick a round.
 *
 * - `open`: picks can be made or changed until `deadline`.
 * - `locked`: the deadline has passed; picks are sealed and will be revealed.
 * - `empty`: no match in the round has a kickoff to lock at (no matches yet, or every one
 *   postponed or cancelled), so there is nothing to pick. With picks saved, it still locks at the
 *   deadline they are sealed to.
 */
export type RoundWindow =
  | { readonly state: 'open'; readonly deadline: Date }
  | { readonly state: 'locked'; readonly deadline: Date }
  | { readonly state: 'empty' };

// Postponed matches have no real kickoff until they are rescheduled (the feed sets them back to
// scheduled with the new time), and cancelled ones never kick off.
const SETS_DEADLINE: ReadonlySet<MatchStatus> = new Set(['scheduled', 'live', 'finished']);

/**
 * The deadline the fixtures give a round: the first kickoff among matches that will actually be
 * played at their kickoff time. Null when there is none. Saved picks can close the round earlier:
 * use `roundWindow` to know where a round stands.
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
 * Where a round stands at `now`. Its deadline is the first kickoff or `closesBy`, whichever is
 * earlier, so once a pick is saved, a postponed first match no longer moves the deadline past the
 * moment that pick can be opened. A locked round stays locked, for the same reason.
 */
export function roundWindow(
  matches: Iterable<ScheduledMatch>,
  now: Date,
  { lockedAt, closesBy }: RoundRecord,
): RoundWindow {
  if (lockedAt !== null) return { state: 'locked', deadline: new Date(instant(lockedAt)) };
  const kickoff = roundDeadline(matches);
  const latest = closesBy === null ? null : new Date(instant(closesBy));
  const deadline = kickoff === null || (latest !== null && latest < kickoff) ? latest : kickoff;
  if (deadline === null) return { state: 'empty' };
  if (instant(now) >= deadline.getTime()) return { state: 'locked', deadline };
  return kickoff === null ? { state: 'empty' } : { state: 'open', deadline };
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const two = (n: number) => String(n).padStart(2, '0');

/**
 * Time left until `deadline`, down to the second (#575): "1d 16h 05m 09s", "2h 05m 00s",
 * "12m 30s", "45s", and "0s" once it has passed. Minutes and seconds take two digits after a
 * bigger unit, so a ticking counter doesn't jump about. Rounds down, so it never promises more
 * time than there is. Days are 24 hours of real time, so a daylight saving change in between
 * doesn't shift it.
 */
export function formatCountdown(deadline: Date, now: Date): string {
  const left = Math.max(0, instant(deadline) - instant(now));
  const days = Math.floor(left / DAY);
  const hours = Math.floor((left % DAY) / HOUR);
  const minutes = Math.floor((left % HOUR) / MINUTE);
  const seconds = Math.floor((left % MINUTE) / SECOND);
  if (days > 0) return `${String(days)}d ${String(hours)}h ${two(minutes)}m ${two(seconds)}s`;
  if (hours > 0) return `${String(hours)}h ${two(minutes)}m ${two(seconds)}s`;
  if (minutes > 0) return `${String(minutes)}m ${two(seconds)}s`;
  return `${String(seconds)}s`;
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

/** The time in milliseconds, refusing an invalid Date rather than letting NaN compare false. */
function instant(at: Date): number {
  const time = at.getTime();
  if (Number.isNaN(time)) throw new RangeError('Expected a valid date.');
  return time;
}

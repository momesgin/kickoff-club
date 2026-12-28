/** Why a copy was made. It is part of the copy's name. */
export const REASONS = ['nightly', 'manual', 'deadline', 'migration'] as const;
export type Reason = (typeof REASONS)[number];

export const isReason = (value: string): value is Reason =>
  (REASONS as readonly string[]).includes(value);

export interface Copy {
  readonly name: string;
  /** When the copy was started: everything saved before then is in it. */
  readonly takenAt: Date;
}

const NAME = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z-[a-z]+\.dump\.age$/;

/** For example `2026-12-28T10-23-05Z-nightly.dump.age`, so names sort by time. */
export const copyName = (takenAt: Date, reason: Reason): string =>
  `${takenAt.toISOString().slice(0, 19).replaceAll(':', '-')}Z-${reason}.dump.age`;

/** The newest of the stored copies. Files with any other kind of name are ignored. */
export const newestCopy = (names: readonly string[]): Copy | undefined => {
  const name = names
    .filter((candidate) => NAME.test(candidate))
    .toSorted()
    .at(-1);
  if (name === undefined) return undefined;
  return { name, takenAt: new Date(name.replace(NAME, '$1T$2:$3:$4Z')) };
};

/** A copy may be this old before the check fails: one missed night, plus time for a late run. */
export const MAX_AGE_HOURS = 36;

/** What is wrong with the newest copy's age, or undefined when it is fresh enough. */
export const ageProblem = (newest: Copy | undefined, now: Date): string | undefined => {
  if (newest === undefined) return 'There is no copy of the database at all.';
  const hours = (now.getTime() - newest.takenAt.getTime()) / 3_600_000;
  if (hours <= MAX_AGE_HOURS) return undefined;
  return `The newest copy (${newest.name}) is ${String(Math.floor(hours))} hours old. The limit is ${String(MAX_AGE_HOURS)}.`;
};

/** Whether picks have closed since the newest copy, so the closed picks are in no copy yet. */
export const isDeadlineCopyDue = (lastDeadline: Date | null, newest: Copy | undefined): boolean =>
  lastDeadline !== null && (newest === undefined || newest.takenAt <= lastDeadline);

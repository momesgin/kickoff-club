import { groupByDay } from '../activity-days.ts';

import type { Day } from '../activity-days.ts';
import type { ActivityDetails, ActivityEntry } from '@kickoff/db';

const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

/** What the admin did, after their name: "sent a reminder to 3 players." */
const what = (details: ActivityDetails): string => {
  switch (details.kind) {
    case 'reminder_sent':
      return `sent a reminder to ${count(details.players, 'player')}.`;
    case 'request_answered':
      return details.approved
        ? `approved ${details.name}.`
        : `declined ${details.name}’s request to join.`;
    case 'member_removed':
      return `removed ${details.name} from the league.`;
    case 'placeholder_deleted':
      return `deleted ${details.name}, who wasn’t on the app yet.`;
    case 'co_admin_changed':
      return details.coAdmin
        ? `made ${details.name} a co-admin.`
        : `removed ${details.name} as co-admin.`;
    case 'admin_handed_over':
      return `made ${details.name} the admin.`;
    case 'placeholder_merged':
      return `merged ${details.from}, who wasn’t on the app yet, into ${details.into}.`;
    case 'placeholder_renamed':
      return `renamed ${details.from}, who isn’t on the app yet, to ${details.to}.`;
    case 'pool_renamed':
      return `renamed the league to “${details.name}”.`;
    case 'prize_note_changed':
      return details.note === null
        ? 'removed the prize note.'
        : `changed the prize note to “${details.note}”.`;
    case 'pool_logo_changed':
      return details.reset
        ? 'set the league image back to the trophy.'
        : 'changed the league image.';
    case 'team_logos_changed':
      return 'changed the team images.';
    case 'import_saved': {
      const added =
        details.playersAdded === 0
          ? ''
          : details.playersAdded === details.players
            ? `, all of them not on the app yet`
            : `, ${String(details.playersAdded)} of them not on the app yet`;
      return `imported ${details.total ? 'new totals' : 'starting points'} for ${count(details.players, 'player')}${added}.`;
    }
    case 'starting_points_set':
      return `changed ${details.name}’s ${details.total ? 'total' : 'starting points'} from ${String(details.from)} to ${String(details.to)}.`;
    case 'placeholder_added':
      return `added ${details.name}, who isn’t on the app yet, with ${count(details.points, 'starting point')}.`;
  }
};

/** A line of the activity log: "Kaveh sent a reminder to 3 players." */
export const activitySentence = (entry: ActivityEntry): string =>
  `${entry.actorName ?? 'An admin'} ${what(entry.details)}`;

export type ActivityDay = Day<{
  readonly id: string;
  readonly sentence: string;
  readonly time: string;
  /** For the `<time>` element. */
  readonly dateTime: string;
}>;

/**
 * The log grouped by day in the viewer's time zone (Penpot `phone / manage-activity`), newest
 * first, each line with its time.
 */
export const activityDays = (
  entries: readonly ActivityEntry[],
  timeZone: string,
  now: Date,
): ActivityDay[] =>
  groupByDay(entries, timeZone, now, (entry, when) => ({
    id: entry.id,
    sentence: activitySentence(entry),
    ...when,
  }));

/**
 * Admin actions that change players' points. Everyone sees these on the Table (#301); the rest
 * stay in Manage › Activity.
 */
export const pointChangeKinds = [
  'import_saved',
  'placeholder_deleted',
  'placeholder_merged',
  'starting_points_set',
  'placeholder_added',
] as const satisfies readonly ActivityDetails['kind'][];

export interface PointChange {
  readonly id: string;
  readonly sentence: string;
  /** "12 Dec", in the viewer's time zone. */
  readonly date: string;
  /** For the `<time>` element. */
  readonly dateTime: string;
}

/** The Table's "Changes to points" list, newest first, each line with its day. */
export const pointChanges = (
  entries: readonly ActivityEntry[],
  timeZone: string,
): PointChange[] => {
  const date = new Intl.DateTimeFormat('en-GB', { timeZone, day: 'numeric', month: 'short' });
  return entries.map((entry) => ({
    id: entry.id,
    sentence: activitySentence(entry),
    date: date.format(entry.at),
    dateTime: entry.at.toISOString(),
  }));
};

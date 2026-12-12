import { checkTables, planImport } from '@kickoff/import';

import { parseReading } from './view.ts';

import type { ImportContext, ImportPlayer, SaveImportInput } from '@kickoff/db';
import type { ImportPlan, PoolPlayer, TableCheck } from '@kickoff/import';

/** What a name in the screenshots becomes: a member, a new imported player, the same as another name, or left out. */
export type NameChoice =
  | { readonly kind: 'member'; readonly membershipId: string }
  | { readonly kind: 'new' }
  | { readonly kind: 'same'; readonly key: string }
  | { readonly kind: 'skip' };

const NEW = 'new';
const SKIP = 'skip';

export const choiceValue = (choice: NameChoice): string => {
  if (choice.kind === 'member') return `member:${choice.membershipId}`;
  if (choice.kind === 'same') return `same:${choice.key}`;
  return choice.kind;
};

/** A choice as the form sent it; anything unknown is left out rather than guessed. */
export const parseChoice = (value: unknown): NameChoice => {
  if (typeof value !== 'string') return { kind: 'skip' };
  if (value === NEW) return { kind: 'new' };
  if (value.startsWith('member:')) return { kind: 'member', membershipId: value.slice(7) };
  if (value.startsWith('same:')) return { kind: 'same', key: value.slice(5) };
  return { kind: 'skip' };
};

/** The form field for a name. Keys are normalised names, so they're safe in a field name. */
export const nameField = (key: string) => `name:${key}`;

export interface ReviewView {
  readonly rounds: readonly {
    readonly key: number;
    readonly label: string;
    readonly hint: string;
  }[];
  readonly names: readonly {
    readonly key: string;
    readonly written: string;
    readonly detail: string;
    readonly field: string;
    readonly options: readonly { readonly value: string; readonly label: string }[];
    readonly chosen: string;
  }[];
  readonly notes: readonly string[];
  /** "Save Matchweeks 1 to 14", or null when there's nothing to save. */
  readonly save: string | null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

const roundRange = (label: string, numbers: readonly number[]) => {
  const [first] = numbers;
  const last = numbers.at(-1);
  if (first === undefined || last === undefined) return '';
  if (first === last) return `${label} ${String(first)}`;
  const contiguous = numbers.every((n, i) => n === first + i);
  return contiguous
    ? `${label}s ${String(first)} to ${String(last)}`
    : plural(numbers.length, label.toLocaleLowerCase('en-GB'));
};

/** The "Check the import" page (Penpot `phone / import-review`): rounds found, then names to confirm. */
export const reviewView = (
  plan: ImportPlan,
  players: readonly PoolPlayer[],
  roundLabel: string,
): ReviewView => {
  const saving = plan.rounds.filter((round) => !round.skipped).map((round) => round.number);
  const memberOptions = [...players]
    .sort((a, b) => a.name.localeCompare(b.name, 'en-GB'))
    .map((player) => ({ value: `member:${player.membershipId}`, label: player.name }));

  const notes = [
    ...(plan.unplaced > 0
      ? [
          `${plural(plan.unplaced, 'picks grid')} matched no fixtures this season, so ${plan.unplaced === 1 ? 'it’s' : 'they’re'} left out.`,
        ]
      : []),
    ...(plan.unreadable > 0
      ? [`${plural(plan.unreadable, 'pick')} couldn’t be read and will count as missed.`]
      : []),
  ];

  return {
    rounds: plan.rounds.map((round) => ({
      key: round.number,
      label: `${roundLabel} ${String(round.number)}`,
      hint: round.skipped
        ? 'Not saved: picks for it aren’t closed yet'
        : [
            `${String(round.found)} of ${plural(round.columns, 'match', 'matches')} found`,
            ...(round.notFound.length > 0 ? [`not found: ${round.notFound.join(', ')}`] : []),
            ...(round.screenshots > 1
              ? [`${String(round.screenshots)} screenshots, the last one used`]
              : []),
          ].join(' · '),
    })),
    names: plan.names.map((name) => {
      // "Same as" only points at names that aren't a member already (for those, pick the member).
      const others = plan.names.filter(
        (other) => other.key !== name.key && other.suggestion === null,
      );
      return {
        key: name.key,
        written: name.written,
        detail: plural(name.picks, 'pick'),
        field: nameField(name.key),
        options: [
          ...memberOptions,
          { value: NEW, label: `New imported player: ${name.written}` },
          ...others.map((other) => ({
            value: `same:${other.key}`,
            label: `Same as ${other.written}`,
          })),
          { value: SKIP, label: 'Leave out' },
        ],
        chosen: name.suggestion ? `member:${name.suggestion}` : NEW,
      };
    }),
    notes,
    save:
      saving.length > 0 && plan.picks.length > 0 ? `Save ${roundRange(roundLabel, saving)}` : null,
  };
};

/**
 * Turns the plan and the admin's choices into picks to save. "Same as" follows one step only: to
 * a member or a new player, never to another "same as", so a loop can't form.
 */
export const resolvePicks = (
  plan: ImportPlan,
  choose: (key: string) => NameChoice,
): SaveImportInput['picks'] => {
  const written = new Map(plan.names.map((name) => [name.key, name.written]));
  const playerFor = (key: string, follow: boolean): ImportPlayer | null => {
    const choice = choose(key);
    if (choice.kind === 'member') return { membershipId: choice.membershipId };
    if (choice.kind === 'new') return { newName: written.get(key) ?? key };
    if (choice.kind === 'same' && follow && written.has(choice.key)) {
      return playerFor(choice.key, false);
    }
    return null;
  };
  const players = new Map(plan.names.map((name) => [name.key, playerFor(name.key, true)]));

  // Two names for one player (merged by "same as") may both have picked a match: keep the first.
  const seen = new Set<string>();
  return plan.picks.flatMap((pick) => {
    const player = players.get(pick.name);
    if (!player) return [];
    const who = 'membershipId' in player ? player.membershipId : `new:${player.newName}`;
    if (seen.has(`${who}:${pick.matchId}`)) return [];
    seen.add(`${who}:${pick.matchId}`);
    return [{ player, matchId: pick.matchId, side: pick.side }];
  });
};

/** The plan for a pool's saved readings against its season. */
export const poolPlan = (
  context: ImportContext,
  readings: readonly { readonly id: string; readonly reading: unknown }[],
): ImportPlan =>
  planImport({
    readings: readings.map((row) => ({ id: row.id, screenshot: parseReading(row.reading) })),
    teams: context.teams,
    matches: context.matches,
    players: context.players,
    importable: new Set(context.importable),
  });

const listRounds = (label: string, numbers: readonly number[]) => {
  const text = numbers.map(String);
  if (text.length <= 1) return `${label} ${text.join('')}`;
  return `${label}s ${text.slice(0, -1).join(', ')} and ${text.at(-1) ?? ''}`;
};

/** The check against the league tables (#129), in plain words, or null when there's nothing to say. */
export interface TableNotes {
  readonly kind: 'info' | 'warning';
  readonly title: string;
  readonly lines: readonly string[];
}

/**
 * What the table check found: the players whose wins differ, and where to look; or that
 * everyone matched; or which picks grids to add so a table can be checked.
 */
export const tableNotes = (check: TableCheck | null, roundLabel: string): TableNotes | null => {
  if (!check) return null;
  const table = (round: number) => `your ${roundLabel} ${String(round)} table`;
  const extra = [
    ...(check.missing.length > 0
      ? [
          `Add the picks ${check.missing.length === 1 ? 'grid' : 'grids'} for ${listRounds(roundLabel, check.missing)} to check against your latest table.`,
        ]
      : []),
    ...(check.unplaced > 0
      ? [
          `${plural(check.unplaced, 'table')} didn’t fit any ${roundLabel.toLocaleLowerCase('en-GB')}, so ${check.unplaced === 1 ? 'it isn’t' : 'they aren’t'} checked.`,
        ]
      : []),
  ];

  if (check.round === null) {
    return extra.length > 0
      ? { kind: 'info', title: 'The tables can’t be checked yet', lines: extra }
      : null;
  }
  if (check.differences.length === 0) {
    if (check.compared === 0) {
      return {
        kind: 'info',
        title: `No names in ${table(check.round)} match the picks grids`,
        lines: extra,
      };
    }
    return { kind: 'info', title: `Everyone’s wins match ${table(check.round)}`, lines: extra };
  }
  const others = check.compared - check.differences.length;
  return {
    kind: 'warning',
    title: `Some wins don’t match ${table(check.round)}`,
    lines: [
      ...check.differences.map(
        (difference) =>
          `${difference.written}: ${plural(difference.pickWins, 'win')} from the picks, ${String(difference.tableWins)} in the table. Check ${listRounds(roundLabel, difference.rounds)}.`,
      ),
      ...(others > 0 ? ['Everyone else matched the table exactly.'] : []),
      ...extra,
    ],
  };
};

/** The pool's saved readings checked against its league tables. */
export const poolTableNotes = (
  context: ImportContext,
  readings: readonly { readonly id: string; readonly reading: unknown }[],
  plan: ImportPlan,
  roundLabel: string,
): TableNotes | null =>
  tableNotes(
    checkTables({
      readings: readings.map((row) => ({ screenshot: parseReading(row.reading) })),
      plan,
      matches: context.matches,
      firstRound: context.firstRound,
    }),
    roundLabel,
  );

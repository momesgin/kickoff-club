import { planImport } from '@kickoff/import';

import { parseStartingPoints } from '../pools/members.ts';
import { parseReading } from './view.ts';

import type { ImportContext, ImportMode, ImportPlayer, SaveImportInput } from '@kickoff/db';
import type { ImportPlan, PoolPlayer } from '@kickoff/import';

/** What a name in the import becomes: a member, a new player who isn't on the app yet, or left out. */
export type NameChoice =
  | { readonly kind: 'member'; readonly membershipId: string }
  | { readonly kind: 'new' }
  | { readonly kind: 'skip' };

const NEW = 'new';
const SKIP = 'skip';

export const choiceValue = (choice: NameChoice): string =>
  choice.kind === 'member' ? `member:${choice.membershipId}` : choice.kind;

/** A choice as the form sent it; anything unknown is left out rather than guessed. */
export const parseChoice = (value: unknown): NameChoice => {
  if (typeof value !== 'string') return { kind: 'skip' };
  if (value === NEW) return { kind: 'new' };
  if (value.startsWith('member:')) return { kind: 'member', membershipId: value.slice(7) };
  return { kind: 'skip' };
};

/** The form fields for a name. Keys are normalised names, so they're safe in a field name. */
export const nameField = (key: string) => `name:${key}`;
export const pointsField = (key: string) => `points:${key}`;

export interface ReviewName {
  readonly key: string;
  readonly written: string;
  /** "From the table" or "12 correct picks". */
  readonly detail: string;
  readonly field: string;
  readonly pointsField: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly chosen: string;
  readonly points: number;
}

export interface ReviewView {
  /** The picks grids' rounds, shown only when the points come from them. */
  readonly rounds: readonly {
    readonly key: number;
    readonly label: string;
    readonly hint: string;
  }[];
  readonly names: readonly ReviewName[];
  readonly notes: readonly string[];
  /** "Save starting points for 12 players", or null when there's nothing to save. */
  readonly save: string | null;
}

const plural = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

/**
 * The "Check the import" page: one row per name, with who it is and their points. Once the league
 * has started, only a table can be saved, as totals (#671): the app counts the picks itself.
 */
export const reviewView = (
  plan: ImportPlan,
  players: readonly PoolPlayer[],
  roundLabel: string,
  mode: ImportMode = 'starting',
): ReviewView => {
  const memberOptions = [...players]
    .sort((a, b) => a.name.localeCompare(b.name, 'en-GB'))
    .map((player) => ({ value: `member:${player.membershipId}`, label: player.name }));
  const fromPicks = plan.source === 'picks';
  const label = roundLabel.toLocaleLowerCase('en-GB');

  const notes = [
    ...(plan.gridsSetAside > 0
      ? [
          `The points come from the table, so ${plural(plan.gridsSetAside, 'picks grid')} ${plan.gridsSetAside === 1 ? 'isn’t' : 'aren’t'} used.`,
        ]
      : []),
    ...(fromPicks && plan.unplaced > 0
      ? [
          `${plural(plan.unplaced, 'picks grid')} matched no fixtures this season, so ${plan.unplaced === 1 ? 'it’s' : 'they’re'} left out.`,
        ]
      : []),
    ...(fromPicks && plan.unreadable > 0
      ? [`${plural(plan.unreadable, 'pick')} couldn’t be read and count as missed.`]
      : []),
    ...(fromPicks && plan.noResult > 0
      ? [
          `${plural(plan.noResult, 'pick')} ${plan.noResult === 1 ? 'is' : 'are'} for matches with no result yet, so they add nothing.`,
        ]
      : []),
  ];

  return {
    rounds: fromPicks
      ? plan.rounds.map((round) => ({
          key: round.number,
          label: `${roundLabel} ${String(round.number)}`,
          hint: round.skipped
            ? `Not used: the app counts this ${label} itself`
            : [
                `${String(round.found)} of ${plural(round.columns, 'match', 'matches')} found`,
                ...(round.notFound.length > 0 ? [`not found: ${round.notFound.join(', ')}`] : []),
                ...(round.screenshots > 1
                  ? [`${String(round.screenshots)} picks grids, the last one used`]
                  : []),
              ].join(' · '),
        }))
      : [],
    names: plan.names.map((name) => ({
      key: name.key,
      written: name.written,
      detail: name.correct === null ? 'From the table' : plural(name.correct, 'correct pick'),
      field: nameField(name.key),
      pointsField: pointsField(name.key),
      options: [
        ...memberOptions,
        { value: NEW, label: `New player, not on the app yet: ${name.written}` },
        { value: SKIP, label: 'Leave out' },
      ],
      chosen: name.suggestion ? `member:${name.suggestion}` : NEW,
      points: name.points,
    })),
    notes,
    save:
      plan.names.length > 0 && canSave(mode, plan)
        ? `Save ${mode === 'totals' ? 'totals' : 'starting points'} for ${plural(plan.names.length, 'player')}`
        : null,
  };
};

/** Whether what was read can be saved: once a league has started, only a table can. */
export const canSave = (mode: ImportMode, plan: ImportPlan): boolean =>
  mode === 'starting' || (mode === 'totals' && plan.source === 'table');

export type ResolvedPlayers =
  | { readonly ok: true; readonly players: SaveImportInput['players'] }
  | { readonly ok: false; readonly error: string };

/**
 * Turns the admin's choices into starting points to save. Two names can't go to one member: one
 * total would be lost without a word, so the admin picks again.
 */
export const resolvePlayers = (
  plan: ImportPlan,
  players: readonly PoolPlayer[],
  choose: (key: string) => NameChoice,
  pointsOf: (key: string) => FormDataEntryValue | null,
): ResolvedPlayers => {
  const memberName = new Map(players.map((player) => [player.membershipId, player.name]));
  const taken = new Map<string, string>();
  const saving: { player: ImportPlayer; points: number }[] = [];
  for (const name of plan.names) {
    const choice = choose(name.key);
    if (choice.kind === 'skip') continue;
    const points = parseStartingPoints(pointsOf(name.key));
    if (!points.ok) return { ok: false, error: `${name.written}: ${points.error}` };
    if (choice.kind === 'new') {
      saving.push({ player: { newName: name.written }, points: points.value });
      continue;
    }
    const before = taken.get(choice.membershipId);
    if (before !== undefined) {
      const member = memberName.get(choice.membershipId) ?? 'the same player';
      return {
        ok: false,
        error: `${before} and ${name.written} both go to ${member}. Pick another player for one of them, or leave one out.`,
      };
    }
    taken.set(choice.membershipId, name.written);
    saving.push({ player: { membershipId: choice.membershipId }, points: points.value });
  }
  return { ok: true, players: saving };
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
    firstRound: context.firstRound,
    scoring: context.scoring,
  });

import { formatKickoff } from '@kickoff/core';

import { everyonesPicks } from '../results/view.ts';

import type { EveryonesPicksInput, RoundSummary } from '../results/view.ts';
import type { PickStyle } from '@kickoff/core';
import type { TablePicksMatch, TablePicksRow } from '@kickoff/ui';

/** A row of the season table, which the picks beside it follow. */
interface TableRowRef {
  readonly id: string;
  readonly name: string;
  readonly you?: boolean;
}

export interface TablePicksInput {
  readonly round: Pick<RoundSummary, 'number' | 'state'>;
  /** "Matchweek". */
  readonly roundLabel: string;
  readonly matches: EveryonesPicksInput['matches'];
  /** The season table's rows, in its order, and the rows after its "Your place" gap. */
  readonly rows: readonly TableRowRef[];
  readonly aroundYou: readonly TableRowRef[];
  readonly pickStyle: PickStyle;
  /** The viewer's membership id. */
  readonly you: string;
  readonly timeZone: string;
  /**
   * Once the reveal job has opened the round's picks: the picks and the week's leaderboard rows
   * of the players in `rows` and `aroundYou`. Left out before that, so no pick can show.
   */
  readonly revealed?: {
    readonly picks: EveryonesPicksInput['picks'];
    readonly board: EveryonesPicksInput['standings'];
  };
  /** Who is in for the open round, before its deadline. */
  readonly turnout?: {
    /** Matches that can be picked. */
    readonly total: number;
    readonly players: number;
    readonly complete: number;
    /** Null in a league that doesn't name who is in. */
    readonly stillToPick:
      readonly { readonly membershipId: string; readonly picked: number }[] | null;
    readonly pickedAll: readonly string[] | null;
  };
}

/** What the Picks panel beside the table shows: a grid in line with the table, or one line. */
export type TablePicksView =
  | {
      readonly kind: 'grid';
      readonly caption: string;
      readonly matches: TablePicksMatch[];
      readonly rows: TablePicksRow[];
      readonly aroundYou: TablePicksRow[];
      readonly sealed: boolean;
      /** Before the deadline: matches that can be picked. */
      readonly pickable?: number;
    }
  | { readonly kind: 'note'; readonly text: string };

const notPlayed: Partial<Record<string, string>> = {
  postponed: 'postponed',
  cancelled: 'cancelled',
};

/**
 * The header of each match's column: the score once it starts, the kickoff time before, and the
 * whole of it for screen readers.
 */
const matchColumn = (
  match: TablePicksInput['matches'][number],
  timeZone: string,
): Pick<TablePicksMatch, 'line' | 'label'> => {
  const fixture = `${match.home.shortName} v ${match.away.shortName}`;
  const note = notPlayed[match.status];
  if (note !== undefined) return { line: '–', label: `${fixture}, ${note}` };
  const score =
    match.result === null
      ? undefined
      : `${String(match.result.homeScore)}–${String(match.result.awayScore)}`;
  if ((match.status === 'live' || match.status === 'finished') && score !== undefined) {
    const when = match.status === 'live' ? 'live' : 'full time';
    return {
      line: score,
      label: `${match.home.shortName} ${score} ${match.away.shortName}, ${when}`,
    };
  }
  const kickoff = formatKickoff(match.kickoffAt, timeZone);
  return { line: kickoff.split(', ').at(-1) ?? kickoff, label: `${fixture}, ${kickoff}` };
};

/**
 * One round's picks for the rows of the season table beside them (#723), in the table's order so
 * each player's picks sit on the same line as their row. After the reveal: every pick and the
 * week's points. Before the deadline: only whether each player is in, and only in a league that
 * names who is in; otherwise one line with the count.
 */
export const tablePicksView = (input: TablePicksInput): TablePicksView => {
  const caption = `Picks in ${input.roundLabel} ${String(input.round.number)}`;
  const everyone = everyonesPicks({
    matches: input.matches,
    standings: input.revealed?.board ?? [],
    picks: input.revealed?.picks ?? [],
    pickStyle: input.pickStyle,
    you: input.you,
  });
  const byKickoff = [...input.matches].sort(
    (a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime(),
  );
  const matches = everyone.matches.map((match, index): TablePicksMatch => {
    const source = byKickoff[index];
    return {
      ...match,
      ...(source === undefined ? { line: '', label: '' } : matchColumn(source, input.timeZone)),
    };
  });
  const base = (row: TableRowRef): TablePicksRow => ({
    id: row.id,
    name: row.name,
    ...(row.you === true && { you: true }),
  });

  if (input.round.state === 'sealed') {
    const turnout = input.turnout;
    if (turnout === undefined) return { kind: 'note', text: 'Picks are sealed until kickoff.' };
    const { stillToPick, pickedAll } = turnout;
    if (stillToPick === null || pickedAll === null) {
      return {
        kind: 'note',
        text: `Picks are sealed until kickoff. ${String(turnout.complete)} of ${String(turnout.players)} players are in.`,
      };
    }
    const status = (row: TableRowRef): TablePicksRow => {
      const picked = pickedAll.includes(row.id)
        ? turnout.total
        : stillToPick.find((player) => player.membershipId === row.id)?.picked;
      return { ...base(row), ...(picked !== undefined && { picked }) };
    };
    return {
      kind: 'grid',
      caption,
      matches,
      rows: input.rows.map(status),
      aroundYou: input.aroundYou.map(status),
      sealed: true,
      pickable: turnout.total,
    };
  }

  if (input.revealed === undefined) {
    return {
      kind: 'note',
      text: 'Everyone’s picks show here once they open, just after the deadline.',
    };
  }
  const players = new Map(everyone.players.map((player) => [player.id, player]));
  const revealed = (row: TableRowRef): TablePicksRow => {
    const player = players.get(row.id);
    return {
      ...base(row),
      picks: player?.picks ?? {},
      ...(player !== undefined && { week: player.points }),
    };
  };
  return {
    kind: 'grid',
    caption,
    matches,
    rows: input.rows.map(revealed),
    aroundYou: input.aroundYou.map(revealed),
    sealed: false,
  };
};

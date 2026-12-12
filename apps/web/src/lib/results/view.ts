import { formatKickoff, placeLabel, rankByPoints, roundWindow, winningSide } from '@kickoff/core';

import { logoOf, shirtColours } from '../picks/view.ts';

import type { MatchStatus, PickStyle, Side } from '@kickoff/core';
import type {
  PicksMatch,
  PlayerPick,
  PlayerPicks,
  RoundState,
  ResultsCardProps,
} from '@kickoff/ui';

const DAY = 24 * 60 * 60 * 1000;
/**
 * A match more than a week after the round's deadline has been moved (a rearranged fixture). It
 * still counts when it is played, but it doesn't keep the round "live" until then.
 */
const REARRANGED_AFTER = 7 * DAY;

/** A round on the Results page: where it stands, for the title badge and the round list. */
export interface RoundSummary {
  readonly id: string;
  readonly number: number;
  readonly state: RoundState;
  readonly deadline: Date;
}

/**
 * Where each round stands at `now`: `sealed` until its deadline, `live` while any of its matches
 * is being played or still to come that week, `final` once they are all done. Rounds with no
 * match to play are left out.
 */
export const summariseRounds = (
  rounds: readonly {
    id: string;
    number: number;
    lockedAt: Date | null;
    matches: readonly { kickoffAt: Date; status: MatchStatus }[];
  }[],
  now: Date,
): RoundSummary[] =>
  rounds.flatMap((round) => {
    const window = roundWindow(round.matches, now, round.lockedAt);
    if (window.state === 'empty') return [];
    const deadline = window.deadline;
    const underway = round.matches.some(
      (match) =>
        match.status === 'live' ||
        (match.status === 'scheduled' &&
          match.kickoffAt.getTime() < deadline.getTime() + REARRANGED_AFTER),
    );
    const state: RoundState = window.state === 'open' ? 'sealed' : underway ? 'live' : 'final';
    return [{ id: round.id, number: round.number, state, deadline }];
  });

/**
 * The round to show at /results: the latest one past its deadline, so the results people want
 * are one tap away. Before the season's first deadline, the first round.
 */
export const defaultRound = (rounds: readonly RoundSummary[]): RoundSummary | undefined =>
  rounds.findLast((round) => round.state !== 'sealed') ?? rounds[0];

interface TeamRow {
  readonly shortName: string;
  readonly mainColour: string;
  readonly backupColour: string;
  /** The pool's logo for the team, when its admin uploaded one (#211). */
  readonly logo?: string;
}

export interface ResultMatch {
  readonly id: string;
  readonly kickoffAt: Date;
  readonly status: MatchStatus;
  readonly home: TeamRow;
  readonly away: TeamRow;
  readonly result: { readonly homeScore: number; readonly awayScore: number } | null;
  /** The match clock from the fixtures feed while it's live (#247). */
  readonly clock?: {
    readonly minute: number | null;
    readonly addedMinutes: number | null;
    readonly paused: boolean;
    /** When we saw the second half start, if we did (#263). */
    readonly secondHalfAt?: Date | null;
  };
}

export interface ResultCardView extends Pick<
  ResultsCardProps,
  'home' | 'away' | 'status' | 'score' | 'minute' | 'kickoff' | 'split' | 'yourPick' | 'outcome'
> {
  readonly id: string;
}

export interface ResultGroup {
  /** "Sat 6 Dec · 12:30", in the player's time zone. */
  readonly label: string;
  readonly cards: readonly ResultCardView[];
}

export interface ResultCardsInput {
  readonly round: RoundSummary;
  readonly matches: readonly ResultMatch[];
  readonly pickStyle: PickStyle;
  /**
   * Whether the round's picks are open: true once the reveal job has scored the round. Until
   * then nobody's picks show, the viewer's included.
   */
  readonly revealed: boolean;
  /** How the pool picked, per match and side. */
  readonly splits: readonly { matchId: string; side: Side; players: number }[];
  /** The viewer's revealed picks by match id. */
  readonly mine: ReadonlyMap<string, Side>;
  readonly timeZone: string;
  /** For the minute of a live match when the feed doesn't send one. */
  readonly now: Date;
}

const notPlayed: Partial<Record<MatchStatus, string>> = {
  postponed: 'Postponed',
  cancelled: 'Cancelled',
};

/** One card per match, grouped under its kickoff time like My picks. */
export const resultCards = (input: ResultCardsInput): ResultGroup[] => {
  const groups = new Map<string, ResultCardView[]>();
  const sorted = [...input.matches].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  for (const match of sorted) {
    const kickoff = formatKickoff(match.kickoffAt, input.timeZone);
    const [date = '', time = ''] = kickoff.split(', ');
    const label = `${date} · ${time}`;
    const colours = shirtColours(match.home, match.away);
    const score =
      match.result === null
        ? undefined
        : { home: match.result.homeScore, away: match.result.awayScore };
    const card: ResultCardView = {
      id: match.id,
      home: { name: match.home.shortName, colour: colours.home, ...logoOf(match.home) },
      away: { name: match.away.shortName, colour: colours.away, ...logoOf(match.away) },
      ...cardState(input, match, score, { date, time }),
    };
    groups.set(label, [...(groups.get(label) ?? []), card]);
  }
  return [...groups].map(([label, cards]) => ({ label, cards }));
};

const cardState = (
  input: ResultCardsInput,
  match: ResultMatch,
  score: { home: number; away: number } | undefined,
  kickoff: { date: string; time: string },
): Omit<ResultCardView, 'id' | 'home' | 'away'> => {
  if (input.round.state === 'sealed') return { status: 'sealed', kickoff };

  const picks = input.revealed
    ? {
        split: splitOf(input.splits, match.id, input.pickStyle),
        yourPick: input.mine.get(match.id) ?? null,
      }
    : {};
  const note = notPlayed[match.status];
  if (note !== undefined) {
    return { status: 'upcoming', kickoff: { time: '–', date: note }, ...picks };
  }
  const started = match.status === 'live' || kickedOff(match, input.now);
  if (match.status === 'scheduled' && !started) return { status: 'upcoming', kickoff, ...picks };
  if (started || score === undefined) {
    const minute = started ? liveMinute(match, input.now) : undefined;
    return { status: 'live', score, ...(minute !== undefined && { minute }), ...picks };
  }

  const outcome =
    picks.yourPick === undefined
      ? undefined
      : picks.yourPick === winningSide(input.pickStyle, score)
        ? 'right'
        : 'wrong';
  return { status: 'final', score, ...picks, ...(outcome && { outcome }) };
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** How long after its kickoff time a match still "not started" by the feed shows as live. */
const STARTED_FOR = 3 * HOUR;

/**
 * Whether a match the feed still calls scheduled is past its kickoff time. The feed can be a few
 * minutes late to say a match started (#254), so the card goes live on time and the score follows.
 * After a few hours a match the feed never started is more likely late or moved, so it goes back
 * to its kickoff time.
 */
const kickedOff = (match: Pick<ResultMatch, 'kickoffAt' | 'status'>, now: Date): boolean => {
  if (match.status !== 'scheduled') return false;
  const since = now.getTime() - match.kickoffAt.getTime();
  return since >= 0 && since < STARTED_FOR;
};

/**
 * How far the second half's minute is behind the time since kickoff, when we never saw the second
 * half start: a 15-minute break plus some first-half added time (#263). Guessing long keeps the
 * minute from running ahead of the game.
 */
const BREAK_GUESS = 20;

/**
 * The minute of a live match for its badge: "67'", "45+2'", or "HT" while play is stopped. From
 * the fixtures feed when it sends the minute. Otherwise worked out: in the second half from when we
 * saw it start (#263), else from the kickoff time, so it can be a few minutes off. None before the
 * planned kickoff, when the start is late.
 */
export const liveMinute = (
  match: Pick<ResultMatch, 'kickoffAt' | 'clock'>,
  now: Date,
): string | undefined => {
  const clock = match.clock;
  if (clock?.paused) return 'HT';
  const minute = clock?.minute ?? null;
  if (minute !== null) {
    const added = clock?.addedMinutes ? `+${String(clock.addedMinutes)}` : '';
    return `${String(minute)}${added}'`;
  }
  const since = (from: Date) => Math.floor((now.getTime() - from.getTime()) / MINUTE) + 1;
  const secondHalfAt = clock?.secondHalfAt ?? null;
  if (secondHalfAt !== null) {
    const second = 45 + Math.max(since(secondHalfAt), 1);
    return second <= 90 ? `${String(second)}'` : "90+'";
  }
  const played = since(match.kickoffAt);
  if (played < 1) return undefined;
  if (played <= 45) return `${String(played)}'`;
  if (played <= 45 + BREAK_GUESS) return "45+'";
  if (played <= 90 + BREAK_GUESS) return `${String(played - BREAK_GUESS)}'`;
  return "90+'";
};

const splitOf = (
  splits: ResultCardsInput['splits'],
  matchId: string,
  pickStyle: PickStyle,
): { home: number; away: number; draw?: number } => {
  const count = (side: Side) =>
    splits.find((split) => split.matchId === matchId && split.side === side)?.players ?? 0;
  return pickStyle === 'home_draw_away'
    ? { home: count('home'), away: count('away'), draw: count('draw') }
    : { home: count('home'), away: count('away') };
};

export interface StandingRowInput {
  readonly membershipId: string;
  readonly name: string | null;
  readonly placeholderName: string | null;
  readonly roundPoints: number;
  readonly correct: number;
}

export interface RoundStat {
  readonly value: string;
  readonly label: string;
}

export interface RoundStats {
  readonly winner?: RoundStat;
  readonly yourCorrect?: RoundStat;
  readonly yourRank?: RoundStat;
}

/** A player's name, or the name an import gave them. */
const nameOf = (row: StandingRowInput) => row.name ?? row.placeholderName ?? 'A player';

/** "Ana", "Ana and Ben", "3 players": who tops the round, short enough for a stat card. */
const namesOf = (names: readonly string[]): string => {
  if (names.length <= 2) return names.join(' and ');
  return `${String(names.length)} players`;
};

/**
 * The stat cards above the results: who won the round (or leads it while it's live), how many
 * the viewer got right, and where that puts them in the round. Empty until the round's picks are
 * open and a match has finished.
 */
export const roundStats = ({
  state,
  standings,
  you,
  counted,
}: {
  state: RoundState;
  standings: readonly StandingRowInput[];
  /** The viewer's membership in this pool. */
  you: string;
  /** Matches finished so far, the "of 10" in "8 of 10". */
  counted: number;
}): RoundStats => {
  if (state === 'sealed' || standings.length === 0 || counted === 0) return {};

  const points = standings.map((row) => row.roundPoints);
  const best = Math.max(...points);
  const top = standings.filter((row) => row.roundPoints === best);
  const topCorrect = Math.max(...top.map((row) => row.correct));
  const of = (correct: number) => `${String(correct)} of ${String(counted)}`;
  const stats: { -readonly [K in keyof RoundStats]: RoundStats[K] } = {
    winner: {
      // The viewer reads as "You", first: "You and Ana".
      value: namesOf(
        top
          .toSorted((a, b) => Number(b.membershipId === you) - Number(a.membershipId === you))
          .map((row) => (row.membershipId === you ? 'You' : nameOf(row))),
      ),
      label: `${state === 'live' ? 'Leading' : 'Round winner'} · ${of(topCorrect)}`,
    },
  };

  const index = standings.findIndex((row) => row.membershipId === you);
  const mine = standings[index];
  if (mine !== undefined) {
    const ranks = rankByPoints(points);
    const rank = ranks[index] ?? 1;
    stats.yourCorrect = { value: of(mine.correct), label: 'Your correct picks' };
    stats.yourRank = {
      value: placeLabel(rank, ranks.filter((other) => other === rank).length > 1),
      label: 'Your round rank',
    };
  }
  return stats;
};

const stateWords = { sealed: 'Sealed', live: 'Live', final: 'Finished' } as const;

/**
 * The second line of a round in the round list: who won it and how the viewer did once it has
 * results ("Won by Ana · you 8 of 10"), else its date and state ("Sat 13 Dec · Sealed").
 */
export const roundDetail = (round: RoundSummary, stats: RoundStats, timeZone: string): string => {
  if (stats.winner !== undefined) {
    const winner = stats.winner.value.replace(/^You\b/, 'you');
    const lead = round.state === 'live' ? `Live · ${winner} leading` : `Won by ${winner}`;
    return stats.yourCorrect === undefined ? lead : `${lead} · you ${stats.yourCorrect.value}`;
  }
  const [day = ''] = formatKickoff(round.deadline, timeZone).split(', ');
  return `${day} · ${stateWords[round.state]}`;
};

export interface EveryonesPicksInput {
  readonly matches: readonly (ResultMatch & {
    readonly home: TeamRow & { readonly code: string };
    readonly away: TeamRow & { readonly code: string };
  })[];
  readonly standings: readonly StandingRowInput[];
  readonly picks: readonly { membershipId: string; matchId: string; side: Side }[];
  readonly pickStyle: PickStyle;
  readonly you: string;
}

/**
 * The round leaderboard with every player's picks: players by points this round (ties share a
 * place), each pick marked right or wrong once its match is finished. Only for revealed rounds:
 * the standings only exist once every pick is open.
 */
export const everyonesPicks = (
  input: EveryonesPicksInput,
): { matches: PicksMatch[]; players: PlayerPicks[] } => {
  const sorted = [...input.matches].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime());
  const matches = sorted.map((match) => {
    const colours = shirtColours(match.home, match.away);
    return {
      id: match.id,
      home: {
        code: match.home.code,
        name: match.home.shortName,
        colour: colours.home,
        ...logoOf(match.home),
      },
      away: {
        code: match.away.code,
        name: match.away.shortName,
        colour: colours.away,
        ...logoOf(match.away),
      },
    };
  });
  const winners = new Map(
    sorted.flatMap((match) =>
      match.status === 'finished' && match.result !== null
        ? [
            [
              match.id,
              winningSide(input.pickStyle, {
                home: match.result.homeScore,
                away: match.result.awayScore,
              }),
            ] as const,
          ]
        : [],
    ),
  );

  const rows = [...input.standings].sort(
    (a, b) => b.roundPoints - a.roundPoints || nameOf(a).localeCompare(nameOf(b)),
  );
  const ranks = rankByPoints(rows.map((row) => row.roundPoints));
  const players = rows.map((row, i): PlayerPicks => {
    const rank = ranks[i] ?? 1;
    const picks: Record<string, PlayerPick> = {};
    for (const pick of input.picks) {
      if (pick.membershipId !== row.membershipId) continue;
      const winner = winners.get(pick.matchId);
      picks[pick.matchId] =
        winner === undefined
          ? { side: pick.side }
          : { side: pick.side, outcome: winner === pick.side ? 'right' : 'wrong' };
    }
    return {
      id: row.membershipId,
      name: nameOf(row),
      rank,
      tied: ranks.filter((other) => other === rank).length > 1,
      correct: row.correct,
      points: row.roundPoints,
      you: row.membershipId === input.you,
      picks,
    };
  });
  return { matches, players };
};

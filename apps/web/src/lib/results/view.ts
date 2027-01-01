import {
  EXACT_SCORE_POINTS,
  formatKickoff,
  outcomeOf,
  placeLabel,
  RIGHT_RESULT_POINTS,
  roundWindow,
  scorePick,
  winningSide,
} from '@kickoff/core';

import { logoOf, shirtColours } from '../picks/view.ts';
import { poolHref } from '../pools/current.ts';

import type { MatchStatus, PickStyle, Score, Side, Tap } from '@kickoff/core';
import type {
  MatchPicker,
  MostPickedScore,
  PickListRow,
  PicksMatch,
  PlayerPick,
  PlayerPicks,
  RoundState,
  ResultsCardProps,
  ScorePoints,
} from '@kickoff/ui';
import type { Route } from 'next';

const DAY = 24 * 60 * 60 * 1000;
/**
 * A match more than a week after the round's deadline has been moved (a rearranged fixture). It
 * still counts when it is played, but it doesn't keep the round going until then.
 */
const REARRANGED_AFTER = 7 * DAY;
/** Only kickoffs are stored, so a match counts as over two hours after its kickoff. */
const MATCH_LENGTH = 2 * 60 * 60 * 1000;
/** How long before its deadline the next round takes over Results and a league's Picks tab. */
const DEADLINE_CLOSE = 2 * DAY;

/** A round on the Results page: where it stands, for the title badge and the round list. */
export interface RoundSummary {
  readonly id: string;
  readonly number: number;
  readonly state: RoundState;
  readonly deadline: Date;
  /**
   * When the page starts checking for Live: the deadline of a `sealed` round, the next kickoff of
   * an `ongoing` one.
   */
  readonly nextKickoff?: Date;
  /** Once the round is `final`: about when its last match ended, moved matches left out. */
  readonly endedAt?: Date;
}

/**
 * Where each round stands at `now`: `sealed` until its deadline, `live` while the fixtures feed
 * says one of its matches is being played, `ongoing` while no match is on but some are still to
 * come that week or have a result to confirm, `final` once they are all done. Rounds with no match to play are left out.
 */
export const summariseRounds = (
  rounds: readonly {
    id: string;
    number: number;
    lockedAt: Date | null;
    closesBy: Date | null;
    matches: readonly { kickoffAt: Date; status: MatchStatus; ended?: boolean }[];
  }[],
  now: Date,
): RoundSummary[] =>
  rounds.flatMap((round): RoundSummary[] => {
    const window = roundWindow(round.matches, now, round);
    if (window.state === 'empty') return [];
    const deadline = window.deadline;
    if (window.state === 'open') {
      return [
        { id: round.id, number: round.number, state: 'sealed', deadline, nextKickoff: deadline },
      ];
    }
    if (round.matches.some((match) => match.status === 'live' && !match.ended)) {
      return [{ id: round.id, number: round.number, state: 'live', deadline }];
    }
    const kickoffs = (status: MatchStatus) =>
      round.matches
        .filter(
          (match) =>
            match.status === status &&
            match.kickoffAt.getTime() < deadline.getTime() + REARRANGED_AFTER,
        )
        .map((match) => match.kickoffAt.getTime());
    // Any live match left here is over, and the page keeps reloading until its result is confirmed.
    const toCome = [...kickoffs('scheduled'), ...kickoffs('live')];
    if (toCome.length === 0) {
      const played = kickoffs('finished');
      return [
        {
          id: round.id,
          number: round.number,
          state: 'final',
          deadline,
          ...(played.length > 0 && { endedAt: new Date(Math.max(...played) + MATCH_LENGTH) }),
        },
      ];
    }
    const nextKickoff = new Date(Math.min(...toCome));
    return [{ id: round.id, number: round.number, state: 'ongoing', deadline, nextKickoff }];
  });

/** The latest round past its deadline. Before the season's first deadline, the first round. */
const latestRound = (rounds: readonly RoundSummary[]): RoundSummary | undefined =>
  rounds.findLast((round) => round.state !== 'sealed') ?? rounds[0];

/** The round players can pick now, as on My picks: the open one with the earliest deadline. */
export const currentOpenRound = (rounds: readonly RoundSummary[]): RoundSummary | undefined =>
  rounds
    .filter((round) => round.state === 'sealed')
    .toSorted((a, b) => a.deadline.getTime() - b.deadline.getTime())[0];

/**
 * The round to show at /results: the latest one past its deadline, then the open round from two
 * days before its own deadline (#721). A round with matches still to play stays until they are
 * done.
 */
export const resultsRound = (
  rounds: readonly RoundSummary[],
  now: Date,
): RoundSummary | undefined => {
  const latest = latestRound(rounds);
  const open = currentOpenRound(rounds);
  if (latest?.state !== 'final' || open === undefined) return latest;
  return now.getTime() >= open.deadline.getTime() - DEADLINE_CLOSE ? open : latest;
};

/**
 * The round a league's Picks tab opens on (#613): the same as Results, but the open round also
 * comes a day after the last match, to see who is in, or as soon as the last match is done for a
 * player with every pick saved for it.
 */
export const picksTabRound = (
  rounds: readonly RoundSummary[],
  { now, allPicked }: { now: Date; allPicked: boolean },
): RoundSummary | undefined => {
  const latest = latestRound(rounds);
  const open = currentOpenRound(rounds);
  if (latest?.state !== 'final' || open === undefined) return latest;
  const ended = latest.endedAt ?? latest.deadline;
  const dayPassed = now.getTime() >= ended.getTime() + DAY;
  return allPicked || dayPassed ? open : resultsRound(rounds, now);
};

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
  /** A live match is over, and its result isn't confirmed yet (#743). */
  readonly ended?: boolean;
  readonly home: TeamRow;
  readonly away: TeamRow;
  readonly result: { readonly homeScore: number; readonly awayScore: number } | null;
  /** The match clock from the fixtures feed while it's live (#247). */
  readonly clock?: {
    readonly minute: number | null;
    readonly addedMinutes: number | null;
    readonly paused: boolean;
  };
}

export interface ResultCardView extends Pick<
  ResultsCardProps,
  | 'home'
  | 'away'
  | 'status'
  | 'score'
  | 'minute'
  | 'kickoff'
  | 'split'
  | 'yourPick'
  | 'outcome'
  | 'yourScore'
  | 'scorePoints'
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
  /** How the pool picked, per match and side. Left out on Results, which belongs to no league. */
  readonly splits?: readonly { matchId: string; side: Side; players: number }[];
  /**
   * The viewer's revealed Home or Away taps by match id, for a player in a home/away league.
   * Leave it out for a player in no home/away league.
   */
  readonly myTaps?: ReadonlyMap<string, Tap>;
  /**
   * The viewer's revealed scores by match id, for a player in a score league (#469). Leave it out
   * for a player in no score league.
   */
  readonly myScores?: ReadonlyMap<string, Score>;
  readonly timeZone: string;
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

  const yourScore = input.myScores?.get(match.id) ?? null;
  const picks: Pick<ResultCardView, 'split' | 'yourPick' | 'yourScore'> = input.revealed
    ? {
        ...(input.splits && { split: splitOf(input.splits, match.id, input.pickStyle) }),
        ...(input.myTaps && { yourPick: input.myTaps.get(match.id) ?? null }),
        ...(input.myScores && { yourScore }),
      }
    : {};
  const note = notPlayed[match.status];
  if (note !== undefined) {
    return { status: 'upcoming', kickoff: { time: '–', date: note }, ...picks };
  }
  if (match.status === 'scheduled') return { status: 'upcoming', kickoff, ...picks };
  if (match.status === 'live' && match.ended && score !== undefined) {
    return { status: 'ended', score, ...picks };
  }
  if (match.status === 'live' || score === undefined) {
    const minute = match.status === 'live' ? liveMinute(match) : undefined;
    return { status: 'live', score, ...(minute !== undefined && { minute }), ...picks };
  }

  // A tap counts in a home/away league, where a draw goes to Away.
  const outcome =
    picks.yourPick === undefined
      ? undefined
      : picks.yourPick === winningSide('home_away', score)
        ? 'right'
        : 'wrong';
  const scorePoints = picks.yourScore === undefined ? undefined : pointsFor(score, picks.yourScore);
  return {
    status: 'final',
    score,
    ...picks,
    ...(outcome && { outcome }),
    ...(scorePoints && { scorePoints }),
  };
};

/**
 * The minute of a live match for its badge, as the fixtures feed sends it: "67'", "45+2'", or "HT"
 * while play is stopped. None when the feed sends no minute.
 */
export const liveMinute = (match: Pick<ResultMatch, 'clock'>): string | undefined => {
  const clock = match.clock;
  if (clock?.paused) return 'HT';
  if (clock === undefined || clock.minute === null) return undefined;
  const added = clock.addedMinutes ? `+${String(clock.addedMinutes)}` : '';
  return `${String(clock.minute)}${added}'`;
};

const SCORE_RULES = { pickStyle: 'score', pointsPerCorrectPick: 1, missedPickPoints: 0 } as const;

/** What a typed score earned against the final score: exact (3), right result (1) or wrong (0). */
export const pointsFor = (final: Score, picked: Score | null): ScorePoints | undefined => {
  if (picked === null) return undefined;
  const scored = scorePick(
    SCORE_RULES,
    { status: 'finished', score: final },
    { tap: null, score: picked },
  );
  if (scored.kind === 'exact') return { kind: 'exact', points: EXACT_SCORE_POINTS };
  if (scored.kind === 'result') return { kind: 'result', points: RIGHT_RESULT_POINTS };
  return { kind: 'wrong', points: 0 };
};

/**
 * The side a player's own pick stands for in a league: a score league reads the typed score by
 * its result, a home/away league the tap. Null when they have no such part open.
 */
export const readMyPick = (
  pickStyle: PickStyle,
  pick: { readonly side: Tap | null; readonly score: Score | null },
): Side | null => {
  if (pickStyle === 'home_away') return pick.side;
  return pick.score === null ? null : outcomeOf(pick.score);
};

const splitOf = (
  splits: NonNullable<ResultCardsInput['splits']>,
  matchId: string,
  pickStyle: PickStyle,
): { home: number; away: number; draw?: number } => {
  const count = (side: Side) =>
    splits.find((split) => split.matchId === matchId && split.side === side)?.players ?? 0;
  return pickStyle === 'score'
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
  /** The viewer's points in a score league, or right picks in a home/away league. */
  readonly yours?: RoundStat;
  readonly yourRank?: RoundStat;
}

/** A player's name, or the name an import gave them. */
const nameOf = (row: StandingRowInput) => row.name ?? row.placeholderName ?? 'A player';

/** "Ana", "Ana and Ben", "3 players": who tops the round, short enough for a stat card. */
const namesOf = (names: readonly string[], count: number): string =>
  count <= 2 ? names.join(' and ') : `${String(count)} players`;

const pointsText = (points: number) => `${String(points)} ${points === 1 ? 'point' : 'points'}`;

/** A row from the round leaders read (#449): a leader of the round, or the viewer. */
export interface RoundLeaderInput extends StandingRowInput {
  /** Place in the round by points; leaders have 1. */
  readonly roundRank: number;
  /** How many players share that place. */
  readonly tiedWith: number;
  /** The most correct picks among the players on these points. */
  readonly topCorrect: number;
}

/**
 * The stat cards above the results: who won the round (or leads it until it's finished), how the
 * viewer did, and where that puts them in the round. Points decide the round, so a score league
 * shows points: its winner can have fewer right picks than someone else (#591). In a home/away
 * league a point is a right pick, shown as "7 of 10". Empty until the round's picks are open and a
 * match has finished. `rows` holds up to two of the round's leaders and the viewer's own row, not
 * the whole round (#449).
 */
export const roundStats = ({
  state,
  pickStyle,
  rows,
  you,
  counted,
}: {
  state: RoundState;
  pickStyle: PickStyle;
  rows: readonly RoundLeaderInput[];
  /** The viewer's membership in this pool. */
  you: string;
  /** Matches finished so far, the "of 10" in "8 of 10". */
  counted: number;
}): RoundStats => {
  const leaders = rows.filter((row) => row.roundRank === 1);
  const [first] = leaders;
  if (state === 'sealed' || first === undefined || counted === 0) return {};

  const score = pickStyle === 'score';
  const result = (points: number, correct: number) =>
    score ? pointsText(points) : `${String(correct)} of ${String(counted)}`;
  const stats: { -readonly [K in keyof RoundStats]: RoundStats[K] } = {
    winner: {
      // The viewer reads as "You", first: "You and Ana".
      value: namesOf(
        leaders
          .toSorted((a, b) => Number(b.membershipId === you) - Number(a.membershipId === you))
          .map((row) => (row.membershipId === you ? 'You' : nameOf(row))),
        first.tiedWith,
      ),
      label: `${state === 'final' ? 'Round winner' : 'Leading'} · ${result(first.roundPoints, first.topCorrect)}`,
    },
  };

  const mine = rows.find((row) => row.membershipId === you);
  if (mine !== undefined) {
    stats.yours = {
      value: result(mine.roundPoints, mine.correct),
      label: score ? 'Your points' : 'Your correct picks',
    };
    stats.yourRank = {
      value: placeLabel(mine.roundRank, mine.tiedWith > 1),
      label: 'Your round rank',
    };
  }
  return stats;
};

const stateWords = {
  sealed: 'Sealed',
  live: 'Live',
  ongoing: 'In progress',
  final: 'Finished',
} as const;

/**
 * The second line of a round in the round list: who won it and how the viewer did once it has
 * results ("Won by Ana · you 7 points"), else its date and state ("Sat 13 Dec · Sealed").
 */
export const roundDetail = (round: RoundSummary, stats: RoundStats, timeZone: string): string => {
  if (stats.winner !== undefined) {
    const winner = stats.winner.value.replace(/^You\b/, 'you');
    const lead =
      round.state === 'final'
        ? `Won by ${winner}`
        : `${round.state === 'live' ? 'Live · ' : ''}${winner} leading`;
    return stats.yours === undefined ? lead : `${lead} · you ${stats.yours.value}`;
  }
  const [day = ''] = formatKickoff(round.deadline, timeZone).split(', ');
  return `${day} · ${stateWords[round.state]}`;
};

/** A row of a round's leaderboard, from the database in leaderboard order (#449). */
export interface BoardRowInput extends StandingRowInput {
  /** Place in the round by points; ties share it. */
  readonly roundRank: number;
  /** How many players share that place. */
  readonly tiedWith: number;
}

export interface EveryonesPicksInput {
  readonly matches: readonly (ResultMatch & {
    readonly home: TeamRow & { readonly code: string };
    readonly away: TeamRow & { readonly code: string };
  })[];
  /** One page of the round's leaderboard, in order, and the viewer's row if it is elsewhere. */
  readonly standings: readonly BoardRowInput[];
  readonly picks: readonly {
    membershipId: string;
    matchId: string;
    side: Side;
    score?: Score | null;
  }[];
  readonly pickStyle: PickStyle;
  readonly you: string;
}

/**
 * The round leaderboard with every player's picks: players by points this round (ties share a
 * place), each pick marked right or wrong once its match is finished. Only for revealed rounds:
 * the standings only exist once every pick is open. Places come from the database, so a page of
 * the leaderboard shows the same places as the whole of it (#449).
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
  const finals = new Map(
    sorted.flatMap((match) =>
      match.status === 'finished' && match.result !== null
        ? [[match.id, { home: match.result.homeScore, away: match.result.awayScore }] as const]
        : [],
    ),
  );

  const players = input.standings.map((row): PlayerPicks => {
    const picks: Record<string, PlayerPick> = {};
    for (const pick of input.picks) {
      if (pick.membershipId !== row.membershipId) continue;
      const final = finals.get(pick.matchId);
      if (input.pickStyle === 'score' && pick.score) {
        // A score league shows the typed score and its points (#469).
        const earned = final === undefined ? undefined : pointsFor(final, pick.score);
        picks[pick.matchId] = {
          side: pick.side,
          score: pick.score,
          ...(earned && {
            points: earned.points,
            outcome: earned.kind === 'wrong' ? 'wrong' : 'right',
          }),
        };
        continue;
      }
      const winner = final === undefined ? undefined : winningSide(input.pickStyle, final);
      picks[pick.matchId] =
        winner === undefined
          ? { side: pick.side }
          : { side: pick.side, outcome: winner === pick.side ? 'right' : 'wrong' };
    }
    return {
      id: row.membershipId,
      name: nameOf(row),
      rank: row.roundRank,
      tied: row.tiedWith > 1,
      correct: row.correct,
      points: row.roundPoints,
      you: row.membershipId === input.you,
      picks,
    };
  });
  return { matches, players };
};

/** The sheet a result card opens: who picked what in that match. */
export interface MatchPicksView {
  /** "Fulham 0 – 2 Brentford", or "Fulham v Brentford" before kickoff. */
  readonly title: string;
  /** "Full time · 12 picks", "Live 67' · 12 picks", "Sun 14 Dec · 16:30 · 12 picks". */
  readonly subtitle: string;
  readonly players: readonly MatchPicker[];
  /** The side that won, at full time. */
  readonly winner?: Side;
  /** `scores` in a score league: players grouped by what their score earned (#469). */
  readonly mode: 'sides' | 'scores';
}

const pointsKind = (points: number | undefined): MatchPicker['points'] =>
  points === undefined
    ? undefined
    : points === EXACT_SCORE_POINTS
      ? 'exact'
      : points === RIGHT_RESULT_POINTS
        ? 'result'
        : 'wrong';

/**
 * One picks sheet per match card, by match id, from everyone's revealed picks. Only for revealed
 * rounds, like `everyonesPicks`: before that, nobody's picks may show.
 */
export const matchPicksSheets = (
  groups: readonly ResultGroup[],
  players: readonly PlayerPicks[],
  pickStyle: PickStyle,
): Record<string, MatchPicksView> => {
  const sheets: Record<string, MatchPicksView> = {};
  for (const card of groups.flatMap((group) => group.cards)) {
    const pickers = players.map((player): MatchPicker => {
      const pick = player.picks[card.id];
      const points = pointsKind(pick?.points);
      return {
        id: player.id,
        name: player.name,
        ...(player.you === true && { you: true }),
        ...(pick !== undefined && { pick: pick.side }),
        ...(pick?.score !== undefined && { score: pick.score }),
        ...(points !== undefined && { points }),
      };
    });
    const picked = pickers.filter((player) => player.pick !== undefined).length;
    const count = `${String(picked)} ${picked === 1 ? 'pick' : 'picks'}`;
    const { score, kickoff } = card;
    const title =
      score === undefined || card.status === 'upcoming'
        ? `${card.home.name} v ${card.away.name}`
        : `${card.home.name} ${String(score.home)} – ${String(score.away)} ${card.away.name}`;
    const when =
      card.status === 'live'
        ? card.minute === undefined
          ? 'Live'
          : `Live ${card.minute}`
        : card.status === 'ended' || card.status === 'final' || card.status === 'corrected'
          ? 'Full time'
          : kickoff === undefined || kickoff.time === '–'
            ? kickoff?.date
            : `${kickoff.date} · ${kickoff.time}`;
    const finished = (card.status === 'final' || card.status === 'corrected') && score;
    sheets[card.id] = {
      title,
      subtitle: [when, count].filter(Boolean).join(' · '),
      players: pickers,
      mode: pickStyle === 'score' ? 'scores' : 'sides',
      ...(finished && { winner: winningSide(pickStyle, score) }),
    };
  }
  return sheets;
};

/**
 * How a league picked each match, by match id, for the lists under the cards on its Picks tab
 * (#496): you first, then by what the pick earned, then by name, and players with no pick last.
 * Only for revealed rounds, like `everyonesPicks`.
 */
export const matchPickLists = (
  groups: readonly ResultGroup[],
  players: readonly PlayerPicks[],
  pickStyle: PickStyle,
): Record<string, PickListRow[]> => {
  const lists: Record<string, PickListRow[]> = {};
  for (const card of groups.flatMap((group) => group.cards)) {
    const rows = players.map((player) => {
      const pick = player.picks[card.id];
      const points = pointsKind(pick?.points);
      const row: PickListRow = {
        id: player.id,
        name: player.name,
        ...(player.you === true && { you: true }),
        ...(pickStyle === 'score'
          ? {
              ...(pick?.score !== undefined && { score: pick.score }),
              ...(points !== undefined &&
                pick?.points !== undefined && { points: { kind: points, points: pick.points } }),
            }
          : {
              ...(pick !== undefined && { side: pick.side }),
              ...(pick?.outcome !== undefined && { outcome: pick.outcome }),
            }),
      };
      const earned =
        pickStyle === 'score' ? (pick?.points ?? 0) : pick?.outcome === 'right' ? 1 : 0;
      const picked = pickStyle === 'score' ? pick?.score !== undefined : pick !== undefined;
      return { row, earned, picked };
    });
    rows.sort(
      (a, b) =>
        Number(b.row.you === true) - Number(a.row.you === true) ||
        Number(b.picked) - Number(a.picked) ||
        b.earned - a.earned ||
        a.row.name.localeCompare(b.row.name),
    );
    lists[card.id] = rows.map(({ row }) => row);
  }
  return lists;
};

/**
 * A big score league's three most picked scores per match (#497), by match id: most players
 * first, then the lower score, each with its share of the match's picks and, at full time, what
 * it earned. Only for revealed rounds: the counts hold revealed scores only.
 */
export const mostPickedScores = (
  groups: readonly ResultGroup[],
  counts: readonly { matchId: string; score: Score; players: number }[],
): Record<string, MostPickedScore[]> => {
  const lists: Record<string, MostPickedScore[]> = {};
  for (const card of groups.flatMap((group) => group.cards)) {
    const mine = counts.filter((entry) => entry.matchId === card.id);
    const total = mine.reduce((sum, entry) => sum + entry.players, 0);
    if (total === 0) continue;
    const final =
      (card.status === 'final' || card.status === 'corrected') && card.score !== undefined
        ? card.score
        : undefined;
    lists[card.id] = mine
      .toSorted(
        (a, b) =>
          b.players - a.players ||
          a.score.home + a.score.away - (b.score.home + b.score.away) ||
          a.score.home - b.score.home,
      )
      .slice(0, 3)
      .map((entry) => {
        const points = final === undefined ? undefined : pointsFor(final, entry.score);
        return {
          score: entry.score,
          share: Math.round((entry.players / total) * 100),
          ...(points && { points }),
        };
      });
  }
  return lists;
};

/** The player's points for the round from their score picks, for the box on top of Results. */
export interface RoundPointsView {
  readonly points: number;
  readonly exact: number;
  readonly result: number;
}

/**
 * Adds up what the player's typed scores earned in the round's finished matches (#495). Every
 * score league scores 3 / 1 / 0 from the same picks, so this is the same in each of them. None
 * until a match has finished, or for a player in no score league (their cards carry no score).
 */
export const roundPoints = (groups: readonly ResultGroup[]): RoundPointsView | undefined => {
  const finished = groups
    .flatMap((group) => group.cards)
    .filter(
      (card) =>
        (card.status === 'final' || card.status === 'corrected') && card.yourScore !== undefined,
    );
  if (finished.length === 0) return undefined;
  const earned = finished.flatMap((card) => (card.scorePoints ? [card.scorePoints] : []));
  return {
    points: earned.reduce((sum, points) => sum + points.points, 0),
    exact: earned.filter((points) => points.kind === 'exact').length,
    result: earned.filter((points) => points.kind === 'result').length,
  };
};

/** A home or away league on Results: how the player did in it, and how it reads a score. */
export interface TapLeagueNote {
  readonly poolId: string;
  /** "Brothers: 6 of 9 right", or the league's name before a match in the round has finished. */
  readonly name: string;
  readonly meta: string;
  /** The league's table. */
  readonly href: Route;
}

/**
 * One note per home or away league the player is in (#495). These leagues read Home or Away from
 * the typed score, so their points differ from the score leagues' and get a line of their own.
 */
export const tapLeagueNotes = (
  leagues: readonly {
    readonly poolId: string;
    readonly poolName: string;
    readonly pickStyle: PickStyle;
  }[],
  mine: readonly { readonly poolId: string; readonly correct: number }[],
  counted: number,
): TapLeagueNote[] =>
  leagues
    .filter((league) => league.pickStyle === 'home_away')
    .map((league) => {
      const row = mine.find((candidate) => candidate.poolId === league.poolId);
      return {
        poolId: league.poolId,
        name:
          row === undefined || counted === 0
            ? league.poolName
            : `${league.poolName}: ${String(row.correct)} of ${String(counted)} right`,
        meta: 'Your score counts as Home or Away. A draw counts as Away.',
        href: poolHref(league.poolId, 'table'),
      };
    });

/**
 * The note in place of the points box when the player has no picks in a round past its deadline
 * (#593). None while the round is open, or when they picked at least one match.
 */
export const noPicksNote = ({
  round,
  picked,
  joinedAt,
  roundLabel,
}: {
  round: RoundSummary;
  /** How many of the round's matches the player picked, opened or not. */
  picked: number;
  /** When they first joined a league of the season. */
  joinedAt: Date | null;
  /** "matchweek", for "this matchweek". */
  roundLabel: string;
}): string | undefined => {
  if (round.state === 'sealed' || picked > 0) return undefined;
  const joinedLate = joinedAt !== null && joinedAt.getTime() > round.deadline.getTime();
  return joinedLate
    ? `You joined after this ${roundLabel}.`
    : `You made no picks this ${roundLabel}.`;
};

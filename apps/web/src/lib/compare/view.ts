import { winningSide } from '@kickoff/core';

import { pointsFor, resultCards } from '../results/view.ts';

import type { ResultCardView, ResultMatch, RoundSummary } from '../results/view.ts';
import type { PickStyle, Score, Side } from '@kickoff/core';
import type { Comparison } from '@kickoff/db';
import type { DuelPick, HeadToHeadProps, PickDuelProps } from '@kickoff/ui';

type SharedRound = Comparison['rounds'][number];

/** The rounds that decide who is ahead: finished ones, so nobody is ahead by an unplayed match. */
export const finishedRounds = (
  shared: readonly SharedRound[],
  rounds: readonly RoundSummary[],
): SharedRound[] => {
  const finished = new Set(
    rounds.filter((round) => round.state === 'final').map((round) => round.id),
  );
  return shared.filter((round) => finished.has(round.roundId));
};

/** Rounds won by each player, on points in the round, and their numbers over those rounds. */
export const headToHead = (
  rounds: readonly SharedRound[],
  pickStyle: PickStyle,
): Pick<HeadToHeadProps, 'won' | 'drawn' | 'stats'> => {
  const total = (read: (player: SharedRound['you']) => number) => ({
    you: rounds.reduce((sum, round) => sum + read(round.you), 0),
    them: rounds.reduce((sum, round) => sum + read(round.them), 0),
  });
  const you = rounds.filter((round) => round.you.points > round.them.points).length;
  const them = rounds.filter((round) => round.them.points > round.you.points).length;
  return {
    won: { you, them },
    drawn: rounds.length - you - them,
    stats: [
      { label: 'Points', ...total((player) => player.points) },
      { label: 'Right picks', ...total((player) => player.correct) },
      ...(pickStyle === 'score'
        ? [{ label: 'Exact scores', ...total((player) => player.exact) }]
        : []),
    ],
  };
};

/** A revealed pick, as `listRoundPicks` gives it. */
export interface RevealedPick {
  readonly membershipId: string;
  readonly matchId: string;
  readonly side: Side;
  readonly score: Score | null;
}

export interface DuelView extends Pick<
  PickDuelProps,
  'home' | 'away' | 'centre' | 'note' | 'yours' | 'theirs'
> {
  readonly id: string;
}

/** What the compare page and popup show: plain data, so a server action can send it. */
export interface CompareView {
  readonly theirName: string;
  /** "Matchweek". */
  readonly roundLabel: string;
  /** Missing until a round that counts for both players is past its deadline. */
  readonly shared?: {
    readonly yourName: string;
    /** How many rounds the numbers come from. */
    readonly finished: number;
    readonly totals: ReturnType<typeof headToHead>;
    /** The number of the round the duels are from. */
    readonly latest: number;
    readonly duels: readonly DuelView[];
  };
}

const goals = ({ home, away }: Score) => `${String(home)} – ${String(away)}`;

/** The same score in a score league, the same side in a home/away one, or no pick from either. */
const samePick = (a: RevealedPick | undefined, b: RevealedPick | undefined): boolean =>
  a?.side === b?.side && a?.score?.home === b?.score?.home && a?.score?.away === b?.score?.away;

const centreOf = (card: ResultCardView): Pick<DuelView, 'centre' | 'note'> => {
  if (card.status === 'upcoming' || card.status === 'sealed') {
    return {
      centre: card.kickoff?.time ?? '–',
      ...(card.kickoff && { note: { text: card.kickoff.date } }),
    };
  }
  return {
    centre: card.score ? goals(card.score) : '–',
    ...(card.status === 'live' && {
      note: { text: card.minute === undefined ? 'Live' : `Live ${card.minute}`, live: true },
    }),
  };
};

/**
 * The round's matches where the two players picked differently, in kickoff order, each with the
 * points it gave them at full time. One player's missing pick counts as a difference.
 */
export const pickDuels = ({
  round,
  matches,
  picks,
  pickStyle,
  pointsPerCorrectPick,
  you,
  them,
  timeZone,
}: {
  round: RoundSummary;
  matches: readonly ResultMatch[];
  picks: readonly RevealedPick[];
  pickStyle: PickStyle;
  /** What a right pick earns in a home/away league. */
  pointsPerCorrectPick: number;
  you: string;
  them: string;
  timeZone: string;
}): DuelView[] => {
  // The cards' own picks stay off: here they show side by side instead.
  const cards = resultCards({ round, matches, pickStyle, revealed: false, timeZone }).flatMap(
    (group) => group.cards,
  );
  const pickOf = (membershipId: string, matchId: string) =>
    picks.find((pick) => pick.membershipId === membershipId && pick.matchId === matchId);
  const duelPick = (pick: RevealedPick | undefined, card: ResultCardView): DuelPick => {
    if (pick === undefined) return { text: null };
    const text = pick.score ? goals(pick.score) : pick.side === 'home' ? 'Home' : 'Away';
    if (card.status !== 'final' || card.score === undefined) return { text };
    if (pick.score) {
      const points = pointsFor(card.score, pick.score);
      return { text, ...(points && { points }) };
    }
    const right = pick.side === winningSide('home_away', card.score);
    return {
      text,
      points: right
        ? { kind: 'result', points: pointsPerCorrectPick }
        : { kind: 'wrong', points: 0 },
    };
  };
  return cards.flatMap((card) => {
    const [mine, other] = [pickOf(you, card.id), pickOf(them, card.id)];
    if (samePick(mine, other)) return [];
    return [
      {
        id: card.id,
        home: card.home,
        away: card.away,
        ...centreOf(card),
        yours: duelPick(mine, card),
        theirs: duelPick(other, card),
      },
    ];
  });
};

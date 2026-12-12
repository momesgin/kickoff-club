import type { CompetitionConfig } from './competitions.ts';
import type { ProviderMatch } from './provider.ts';

/** A match with the round it belongs to, and the round's name when it isn't just a number. */
export interface NumberedMatch extends Omit<ProviderMatch, 'round' | 'stage'> {
  readonly round: number;
  readonly roundName?: string;
}

export interface NumberedRounds {
  readonly matches: readonly NumberedMatch[];
  /** Stages of matches we couldn't give a round, so they were skipped. */
  readonly unknownStages: readonly string[];
}

/**
 * Gives every match a round. A league match keeps the provider's number. A knockout match gets the
 * round of its stage and leg from the competition's config: the earlier of two meetings of the same
 * teams in a stage is the 1st leg.
 */
export const numberRounds = (
  matches: readonly ProviderMatch[],
  competition: Pick<CompetitionConfig, 'knockout'>,
): NumberedRounds => {
  const stages = new Map((competition.knockout ?? []).map((stage) => [stage.stage, stage]));
  const legOf = legs(matches.filter((match) => stages.has(match.stage)));
  const numbered: NumberedMatch[] = [];
  const unknownStages = new Set<string>();

  for (const { stage: stageName, round, ...match } of matches) {
    const stage = stages.get(stageName);
    if (stage === undefined) {
      if (round === null) unknownStages.add(stageName);
      else numbered.push({ ...match, round });
      continue;
    }
    const leg = Math.min(legOf.get(match.externalId) ?? 1, stage.legs);
    numbered.push({
      ...match,
      round: stage.round + leg - 1,
      roundName: stage.legs === 1 ? stage.name : `${stage.name}, ${leg === 1 ? '1st' : '2nd'} leg`,
    });
  }
  return { matches: numbered, unknownStages: [...unknownStages].sort() };
};

/** The leg of each match: its place among the meetings of the same two teams in its stage. */
const legs = (matches: readonly ProviderMatch[]): Map<string, number> => {
  const meetings = new Map<string, ProviderMatch[]>();
  for (const match of matches) {
    const teams = [match.homeTeamExternalId, match.awayTeamExternalId].sort().join(' ');
    const key = `${match.stage} ${teams}`;
    meetings.set(key, [...(meetings.get(key) ?? []), match]);
  }
  const leg = new Map<string, number>();
  for (const pair of meetings.values()) {
    pair
      .sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())
      .forEach((match, i) => leg.set(match.externalId, i + 1));
  }
  return leg;
};

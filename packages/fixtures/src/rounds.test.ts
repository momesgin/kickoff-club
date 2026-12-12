import { describe, expect, it } from 'vitest';

import { COMPETITIONS } from './competitions.ts';
import { numberRounds } from './rounds.ts';

import type { ProviderMatch } from './provider.ts';

const match = (
  externalId: string,
  stage: string,
  round: number | null,
  kickoff: string,
  home = '1',
  away = '2',
): ProviderMatch => ({
  externalId,
  round,
  stage,
  kickoffAt: new Date(kickoff),
  status: 'scheduled',
  homeTeamExternalId: home,
  awayTeamExternalId: away,
  homeTeamCode: `T${home}`,
  awayTeamCode: `T${away}`,
  score: null,
});

const championsLeague = COMPETITIONS['CL'] ?? { knockout: [] };

describe('numberRounds', () => {
  it('keeps a league match’s round number, with no name', () => {
    const { matches } = numberRounds([match('1', 'REGULAR_SEASON', 14, '2026-12-05')], {});

    expect(matches).toEqual([expect.objectContaining({ externalId: '1', round: 14 })]);
    expect(matches[0]).not.toHaveProperty('roundName');
    expect(matches[0]).not.toHaveProperty('stage');
  });

  it('gives each leg of a knockout tie its own round and name', () => {
    const { matches } = numberRounds(
      [
        // The second leg first, with the teams the other way round, to show order doesn't matter.
        match('b', 'LAST_16', null, '2027-03-17', '2', '1'),
        match('a', 'LAST_16', null, '2027-03-10', '1', '2'),
        match('c', 'LAST_16', 9, '2027-03-11', '3', '4'),
      ],
      championsLeague,
    );

    expect(
      matches.map(({ externalId, round, roundName }) => [externalId, round, roundName]),
    ).toEqual([
      ['b', 12, 'Round of 16, 2nd leg'],
      ['a', 11, 'Round of 16, 1st leg'],
      ['c', 11, 'Round of 16, 1st leg'],
    ]);
  });

  it('names a one-match stage without a leg', () => {
    const { matches } = numberRounds([match('f', 'FINAL', null, '2027-05-29')], championsLeague);

    expect(matches).toEqual([expect.objectContaining({ round: 17, roundName: 'Final' })]);
  });

  it('skips a match it can’t give a round, and says which stage it was in', () => {
    const { matches, unknownStages } = numberRounds(
      [
        match('1', 'LEAGUE_STAGE', 8, '2027-01-28'),
        match('2', 'THIRD_PLACE', null, '2027-05-28'),
        match('3', 'THIRD_PLACE', null, '2027-05-28', '3', '4'),
      ],
      championsLeague,
    );

    expect(matches.map((m) => m.externalId)).toEqual(['1']);
    expect(unknownStages).toEqual(['THIRD_PLACE']);
  });
});

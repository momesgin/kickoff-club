import {
  saveMatchUpdates,
  saveSeasonFixtures,
  type Database,
  type FixtureChange,
  type MatchScore,
  type SaveFixturesResult,
} from '@kickoff/db';

import { matchesOn, pollDays } from './live-window.ts';
import { numberRounds } from './rounds.ts';
import { NEUTRAL_KIT } from './teams/team-details.ts';

import type { CompetitionConfig } from './competitions.ts';
import type { FixturesProvider, ProviderMatch, ProviderSeason } from './provider.ts';

export interface SyncChange extends FixtureChange {
  /** The match by team codes, home first: `ARS v CHE`. */
  readonly label: string;
}

export interface SyncResult extends Omit<SaveFixturesResult, 'changes'> {
  readonly changes: readonly SyncChange[];
  readonly competition: string;
  readonly season: string;
  /** Codes of teams with no details of ours, shown in neutral colours until someone adds them. */
  readonly teamsWithoutDetails: readonly string[];
  /** Stages whose matches have no round number and no round in our config, so they were skipped. */
  readonly unknownStages: readonly string[];
}

/** Loads a competition's current season from the provider and saves what changed. */
export const syncCompetition = async (
  provider: FixturesProvider,
  db: Database,
  competition: CompetitionConfig,
): Promise<SyncResult> => {
  const season = await provider.currentSeason(competition.code);
  const teamsWithoutDetails = season.teams
    .map((t) => t.code)
    .filter((code) => !(code in competition.teams))
    .sort();
  const { matches, unknownStages } = numberRounds(season.matches, competition);

  const saved = await saveSeasonFixtures(db, {
    competition: {
      externalId: competition.code,
      slug: competition.slug,
      name: competition.name,
      roundLabel: competition.roundLabel,
    },
    season: {
      externalId: season.externalId,
      name: seasonName(season),
      startsOn: season.startsOn,
      endsOn: season.endsOn,
    },
    teams: season.teams.map((team) => {
      const details = competition.teams[team.code];
      return {
        externalId: team.externalId,
        code: team.code,
        name: details?.name ?? team.name,
        shortName: details?.shortName ?? team.shortName,
        mainColour: details?.mainColour ?? NEUTRAL_KIT.mainColour,
        backupColour: details?.backupColour ?? NEUTRAL_KIT.backupColour,
      };
    }),
    matches,
  });

  return {
    ...saved,
    changes: labelled(saved.changes, season.matches),
    competition: competition.name,
    season: seasonName(season),
    teamsWithoutDetails,
    unknownStages,
  };
};

export interface LiveSyncResult {
  readonly competition: string;
  /** How many matches are on. With none, the database wasn't touched. */
  readonly matchesOn: number;
  readonly changes: readonly SyncChange[];
  /** Provider matches we don't have yet; the next season sync adds them. */
  readonly unknown: readonly string[];
}

/**
 * Brings the status and score of the matches on right now up to date. It asks the provider first
 * (one request) and only touches the database while a match is on. The free database sleeps after
 * 5 idle minutes and has a monthly compute allowance, so a run every 5 minutes that queried it
 * would keep it awake all week and use the allowance up.
 */
export const syncLiveScores = async (
  provider: FixturesProvider,
  db: Database,
  competition: CompetitionConfig,
  now: Date,
): Promise<LiveSyncResult> => {
  const { from, to } = pollDays(now);
  const matches = await provider.matchesBetween(competition.code, from, to);
  const on = matchesOn(matches, now);
  if (on.length === 0) {
    return { competition: competition.name, matchesOn: 0, changes: [], unknown: [] };
  }
  const saved = await saveMatchUpdates(db, matches);
  return {
    competition: competition.name,
    matchesOn: on.length,
    changes: labelled(saved.changes, matches),
    unknown: saved.unknown,
  };
};

/** Adds `ARS v CHE` labels to changes, from the provider's matches. */
const labelled = (
  changes: readonly FixtureChange[],
  matches: readonly Pick<ProviderMatch, 'externalId' | 'homeTeamCode' | 'awayTeamCode'>[],
): SyncChange[] => {
  const labels = new Map(
    matches.map((m) => [m.externalId, `${m.homeTeamCode} v ${m.awayTeamCode}`]),
  );
  return changes.map((change) => ({
    ...change,
    label: labels.get(change.externalId) ?? change.externalId,
  }));
};

/** "2026/27" for a season that spans two years, "2026" for one that doesn't. */
export const seasonName = ({ startsOn, endsOn }: Pick<ProviderSeason, 'startsOn' | 'endsOn'>) => {
  const start = startsOn.slice(0, 4);
  const end = endsOn.slice(0, 4);
  return start === end ? start : `${start}/${end.slice(2)}`;
};

/** A Markdown summary for the GitHub Actions run page. Times are UTC. */
export const formatSyncSummary = (result: SyncResult): string => {
  const lines = [
    `### ${result.competition} ${result.season}`,
    '',
    `${String(result.teams)} teams, ${String(result.rounds)} rounds, ${String(result.matchesAdded)} new matches, ${String(result.changes.length)} changed.`,
  ];
  lines.push(...changesTable(result.changes));
  if (result.teamsWithoutDetails.length > 0) {
    lines.push(
      '',
      `Teams without colours or short names (add them in \`packages/fixtures/src/teams\`): ${result.teamsWithoutDetails.join(', ')}.`,
    );
  }
  if (result.unknownStages.length > 0) {
    lines.push(
      '',
      `Skipped matches in stages with no round (add them to the competition in \`packages/fixtures/src/competitions.ts\`): ${result.unknownStages.join(', ')}.`,
    );
  }
  return `${lines.join('\n')}\n`;
};

/** A Markdown summary of a live score sync, for the GitHub Actions run page. */
export const formatLiveSummary = (result: LiveSyncResult): string => {
  if (result.matchesOn === 0) return `### ${result.competition}\n\nNo matches on.\n`;
  const lines = [
    `### ${result.competition}`,
    '',
    `${String(result.matchesOn)} on, ${String(result.changes.length)} changed.`,
    ...changesTable(result.changes),
  ];
  if (result.unknown.length > 0) {
    lines.push('', `Not in our fixtures yet, skipped: ${result.unknown.join(', ')}.`);
  }
  return `${lines.join('\n')}\n`;
};

const changesTable = (changes: readonly SyncChange[]): string[] => {
  if (changes.length === 0) return [];
  const rows = changes.map((change) => {
    const kickoff = change.kickoffAt
      ? `${utc(change.kickoffAt.from)} → ${utc(change.kickoffAt.to)}`
      : 'unchanged';
    const status = change.status ? `${change.status.from} → ${change.status.to}` : 'unchanged';
    const score = change.score
      ? `${scoreText(change.score.from)} → ${scoreText(change.score.to)}`
      : 'unchanged';
    return `| ${change.label} | ${String(change.round)} | ${kickoff} | ${status} | ${score} |`;
  });
  return [
    '',
    '| Match | Round | Kickoff (UTC) | Status | Score |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
  ];
};

const scoreText = (score: MatchScore | null) =>
  score === null ? 'none' : `${String(score.home)}–${String(score.away)}`;

const utc = (at: Date) => at.toISOString().slice(0, 16).replace('T', ' ');

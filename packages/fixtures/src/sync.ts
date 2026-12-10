import {
  findScoreWindow,
  saveMatchUpdates,
  saveSeasonFixtures,
  type Database,
  type FixtureChange,
  type MatchScore,
  type SaveFixturesResult,
  type ScoreWindow,
} from '@kickoff/db';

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
    matches: season.matches,
  });

  return {
    ...saved,
    changes: labelled(saved.changes, season.matches),
    competition: competition.name,
    season: seasonName(season),
    teamsWithoutDetails,
  };
};

export interface LiveSyncResult {
  readonly competition: string;
  /** The days polled, or null when no match was on and the provider wasn't asked. */
  readonly window: ScoreWindow | null;
  readonly changes: readonly SyncChange[];
  /** Provider matches we don't have yet; the next season sync adds them. */
  readonly unknown: readonly string[];
}

/**
 * Brings the status and score of today's matches up to date. Asks the database first whether any
 * match is on, and only then makes one request to the provider, so running it every few minutes
 * all week costs nothing on days without football.
 */
export const syncLiveScores = async (
  provider: FixturesProvider,
  db: Database,
  competition: CompetitionConfig,
  now: Date,
): Promise<LiveSyncResult> => {
  const window = await findScoreWindow(db, competition.code, now);
  if (window === null) {
    return { competition: competition.name, window, changes: [], unknown: [] };
  }
  const matches = await provider.matchesBetween(competition.code, window.from, window.to);
  const saved = await saveMatchUpdates(db, matches);
  return {
    competition: competition.name,
    window,
    changes: labelled(saved.changes, matches),
    unknown: saved.unknown,
  };
};

/** Adds `ARS v CHE` labels to changes, from the provider's matches. */
const labelled = (
  changes: readonly FixtureChange[],
  matches: readonly ProviderMatch[],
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
  return `${lines.join('\n')}\n`;
};

/** A Markdown summary of a live score sync, for the GitHub Actions run page. */
export const formatLiveSummary = (result: LiveSyncResult): string => {
  if (result.window === null) return `### ${result.competition}\n\nNo matches on.\n`;
  const days =
    result.window.from === result.window.to
      ? result.window.from
      : `${result.window.from} to ${result.window.to}`;
  const lines = [
    `### ${result.competition}`,
    '',
    `${String(result.window.matches)} matches on (${days}), ${String(result.changes.length)} changed.`,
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

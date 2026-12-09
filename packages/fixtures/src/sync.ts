import {
  saveSeasonFixtures,
  type Database,
  type FixtureChange,
  type SaveFixturesResult,
} from '@kickoff/db';

import { NEUTRAL_KIT } from './teams/team-details.ts';

import type { CompetitionConfig } from './competitions.ts';
import type { FixturesProvider, ProviderSeason } from './provider.ts';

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

  const codes = new Map(season.teams.map((t) => [t.externalId, t.code]));
  const labels = new Map(
    season.matches.map((m) => [
      m.externalId,
      `${codes.get(m.homeTeamExternalId) ?? '?'} v ${codes.get(m.awayTeamExternalId) ?? '?'}`,
    ]),
  );

  return {
    ...saved,
    changes: saved.changes.map((change) => ({
      ...change,
      label: labels.get(change.externalId) ?? change.externalId,
    })),
    competition: competition.name,
    season: seasonName(season),
    teamsWithoutDetails,
  };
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
  if (result.changes.length > 0) {
    lines.push('', '| Match | Round | Kickoff (UTC) | Status |', '| --- | --- | --- | --- |');
    for (const change of result.changes) {
      const kickoff = change.kickoffAt
        ? `${utc(change.kickoffAt.from)} → ${utc(change.kickoffAt.to)}`
        : 'unchanged';
      const status = change.status ? `${change.status.from} → ${change.status.to}` : 'unchanged';
      lines.push(`| ${change.label} | ${String(change.round)} | ${kickoff} | ${status} |`);
    }
  }
  if (result.teamsWithoutDetails.length > 0) {
    lines.push(
      '',
      `Teams without colours or short names (add them in \`packages/fixtures/src/teams\`): ${result.teamsWithoutDetails.join(', ')}.`,
    );
  }
  return `${lines.join('\n')}\n`;
};

const utc = (at: Date) => at.toISOString().slice(0, 16).replace('T', ' ');

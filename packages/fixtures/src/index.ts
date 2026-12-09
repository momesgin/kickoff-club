export { createFootballDataClient, FootballDataError } from './adapters/football-data/client.ts';
export type {
  FootballDataClient,
  FootballDataClientOptions,
} from './adapters/football-data/client.ts';
export { createFootballDataProvider } from './adapters/football-data/provider.ts';
export { COMPETITIONS } from './competitions.ts';
export type { CompetitionConfig } from './competitions.ts';
export type { FixturesProvider, ProviderMatch, ProviderSeason, ProviderTeam } from './provider.ts';
export { formatSyncSummary, seasonName, syncCompetition } from './sync.ts';
export type { SyncChange, SyncResult } from './sync.ts';

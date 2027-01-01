export { createFootballDataClient, FootballDataError } from './adapters/football-data/client.ts';
export type {
  FootballDataClient,
  FootballDataClientOptions,
} from './adapters/football-data/client.ts';
export { createFootballDataProvider } from './adapters/football-data/provider.ts';
export { BigBallsError, createBigBallsSource } from './adapters/bigballs/source.ts';
export type { BigBallsSourceOptions } from './adapters/bigballs/source.ts';
export { COMPETITIONS } from './competitions.ts';
export type { CompetitionConfig } from './competitions.ts';
export { withLiveScores } from './live-overlay.ts';
export type { LiveOverlayOptions } from './live-overlay.ts';
export type { LiveScore, LiveScoresSource } from './live-scores.ts';
export { matchesOn, SETTLE_HOURS, STUCK_HOURS } from './live-window.ts';
export type {
  FixturesProvider,
  MatchClock,
  ProviderMatch,
  ProviderSeason,
  ProviderTeam,
} from './provider.ts';
export { savedMatches } from './saved-matches.ts';
export {
  formatLiveSummary,
  formatSyncSummary,
  seasonName,
  syncCompetition,
  syncLiveScores,
} from './sync.ts';
export type { LiveSyncResult, SyncChange, SyncResult } from './sync.ts';

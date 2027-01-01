import { matchesOn } from './live-window.ts';

import type { LiveScore, LiveScoresSource } from './live-scores.ts';
import type { FixturesProvider, ProviderMatch } from './provider.ts';

export interface LiveOverlayOptions {
  /** Told when the live scores source fails. The provider's own scores are used then. */
  readonly onError?: (error: unknown) => void;
  /**
   * Our own saved matches, used when the provider fails, so that the source can still say what is
   * live. Without it, a failing provider fails the whole update.
   */
  readonly saved?: FixturesProvider['matchesBetween'];
  /** Told when the provider fails and `saved` is used. */
  readonly onProviderError?: (error: unknown) => void;
  readonly now?: () => Date;
}

/** After kickoff, the soonest the source can have finished a match the provider hasn't started. */
const SOONEST_END_MS = 90 * 60_000;

/**
 * The provider, with live matches and their scores taken from a faster source (#603). A match is
 * live as soon as either of them says so (#737): the provider can be late. The provider still
 * decides everything else: matchweeks, kickoff times, postponements and when a match is finished,
 * so scoring always uses its final score.
 *
 * While the source gives a match's score, the match has no clock: the provider's minute is behind
 * that score, and the source sends none. When the source fails or doesn't have the match, the
 * provider's own status, score and clock are used, as without it.
 */
export const withLiveScores = (
  provider: FixturesProvider,
  source: LiveScoresSource,
  { onError, saved, onProviderError, now = () => new Date() }: LiveOverlayOptions = {},
): FixturesProvider => ({
  currentSeason: (competitionCode) => provider.currentSeason(competitionCode),

  async matchesBetween(competitionCode, from, to) {
    let matches: readonly ProviderMatch[];
    try {
      matches = await provider.matchesBetween(competitionCode, from, to);
    } catch (error) {
      if (saved === undefined) throw error;
      onProviderError?.(error);
      matches = await saved(competitionCode, from, to);
    }
    const time = now();
    const started = matchesOn(matches, time).filter((match) => match.status !== 'finished');
    if (started.length === 0) return matches;

    const found = new Map<string, LiveScore>();
    try {
      findAll(started, await source.live(competitionCode), found);
      // A match the source has finished drops out of its live list a few minutes before the
      // provider says full time. Its final score is newer than the provider's, so keep it. A
      // match that kicks off late is in neither list, so don't ask about it every time.
      const mayBeOver = (match: ProviderMatch) =>
        match.status === 'live' || time.getTime() - match.kickoffAt.getTime() >= SOONEST_END_MS;
      if (started.some((match) => !found.has(match.externalId) && mayBeOver(match))) {
        findAll(started, await source.finished(competitionCode), found);
      }
    } catch (error) {
      onError?.(error);
    }
    if (found.size === 0) return matches;

    return matches.map((match) => {
      const live = found.get(match.externalId);
      if (live === undefined) return match;
      if (live.score === null) return { ...match, status: 'live' };
      return { ...match, status: 'live', score: live.score, clock: null };
    });
  },
});

/** Adds to `found` each match of ours that one of the source's matches is. */
const findAll = (
  matches: readonly ProviderMatch[],
  scores: readonly LiveScore[],
  found: Map<string, LiveScore>,
) => {
  for (const match of matches) {
    if (found.has(match.externalId)) continue;
    const live = sameMatch(match, scores, matches);
    if (live !== undefined) found.set(match.externalId, live);
  }
};

/**
 * The source's match that is ours: the same kickoff time and the same home and away teams by
 * name. When only one match of each kicks off at that time, the time alone is enough, so a team
 * the two name differently ("Spurs") still gets its score.
 */
export const sameMatch = (
  match: ProviderMatch,
  scores: readonly LiveScore[],
  ours: readonly ProviderMatch[] = [match],
): LiveScore | undefined => {
  const time = match.kickoffAt.getTime();
  const atTime = scores.filter((score) => score.kickoffAt.getTime() === time);
  const byName = atTime.find(
    (score) =>
      sameTeam(match.homeTeamName, score.homeTeamName) &&
      sameTeam(match.awayTeamName, score.awayTeamName),
  );
  if (byName !== undefined) return byName;
  const oursAtTime = ours.filter((other) => other.kickoffAt.getTime() === time);
  return atTime.length === 1 && oursAtTime.length === 1 ? atTime[0] : undefined;
};

/** "Manchester City FC" and "Manchester City" are the same team; so are "AFC Bournemouth" and "Bournemouth". */
const sameTeam = (a: string | undefined, b: string) =>
  a !== undefined && nameKey(a) !== '' && nameKey(a) === nameKey(b);

const FILLER = new Set(['fc', 'afc', 'the']);

const nameKey = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '' && !FILLER.has(word))
    .join(' ');

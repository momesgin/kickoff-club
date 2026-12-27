import { matchesOn } from './live-window.ts';

import type { LiveScore, LiveScoresSource } from './live-scores.ts';
import type { FixturesProvider, ProviderMatch } from './provider.ts';

export interface LiveOverlayOptions {
  /** Told when the live scores source fails. The provider's own scores are used then. */
  readonly onError?: (error: unknown) => void;
  readonly now?: () => Date;
}

/**
 * The provider, with the scores of the matches it says are being played taken from a faster
 * source (#603). The provider still decides everything else: matchweeks, kickoff times, when a
 * match starts counting as live and when it is finished, so scoring always uses its final score.
 *
 * While the source gives a match's score, the match has no clock: the provider's minute is behind
 * that score, and the source sends none. When the source fails or doesn't have the match, the
 * provider's own score and clock are used, as without it.
 */
export const withLiveScores = (
  provider: FixturesProvider,
  source: LiveScoresSource,
  { onError, now = () => new Date() }: LiveOverlayOptions = {},
): FixturesProvider => ({
  currentSeason: (competitionCode) => provider.currentSeason(competitionCode),

  async matchesBetween(competitionCode, from, to) {
    const matches = await provider.matchesBetween(competitionCode, from, to);
    const playing = matchesOn(matches, now()).filter((match) => match.status === 'live');
    if (playing.length === 0) return matches;

    const found = new Map<string, LiveScore>();
    try {
      findAll(playing, await source.live(competitionCode), found);
      // A match the source has finished drops out of its live list a few minutes before the
      // provider says full time. Its final score is newer than the provider's, so keep it.
      if (playing.some((match) => !found.has(match.externalId))) {
        findAll(playing, await source.finished(competitionCode), found);
      }
    } catch (error) {
      onError?.(error);
    }
    if (found.size === 0) return matches;

    return matches.map((match) => {
      const live = found.get(match.externalId);
      return live === undefined ? match : { ...match, score: live.score, clock: null };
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

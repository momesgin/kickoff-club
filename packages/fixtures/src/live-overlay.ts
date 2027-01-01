import { matchesOn } from './live-window.ts';

import type { LiveScore, LiveScoresSource } from './live-scores.ts';
import type { FixturesProvider, ProviderMatch } from './provider.ts';

export interface LiveOverlayOptions {
  /** Told when the live scores source fails. The provider's own scores are used then. */
  readonly onError?: (error: unknown) => void;
  /**
   * Our own saved matches. They say which matches the source has already ended, and stand in when
   * the provider fails, so that the source can still say what is live. Without it, a failing
   * provider fails the whole update.
   */
  readonly saved?: FixturesProvider['matchesBetween'];
  /** Told when the provider fails and `saved` is used. */
  readonly onProviderError?: (error: unknown) => void;
  readonly now?: () => Date;
}

/** After kickoff, the soonest the source can have finished a match. */
const SOONEST_END_MS = 90 * 60_000;

/**
 * The provider, with live matches and their scores taken from a faster source (#603). A match is
 * live as soon as either of them says so (#737): the provider can be late. The provider still
 * decides everything else: matchweeks, kickoff times, postponements and when a match is finished,
 * so scoring always uses its final score. It can be hours late with that, so a match the source has
 * finished stays live but is marked `ended`, and the app shows it as full time (#743).
 *
 * While the source gives a match's score, the match has no clock: the provider's minute is behind
 * that score, and the source sends none. When the source fails or doesn't have the match, the
 * provider's own status, score and clock are used, marked `behind`.
 */
export const withLiveScores = (
  provider: FixturesProvider,
  source: LiveScoresSource,
  { onError, saved, onProviderError, now = () => new Date() }: LiveOverlayOptions = {},
): FixturesProvider => ({
  currentSeason: (competitionCode) => provider.currentSeason(competitionCode),

  async matchesBetween(competitionCode, from, to) {
    let matches: readonly ProviderMatch[];
    let ours: readonly ProviderMatch[] | undefined;
    try {
      matches = await provider.matchesBetween(competitionCode, from, to);
    } catch (error) {
      if (saved === undefined) throw error;
      onProviderError?.(error);
      ours = await saved(competitionCode, from, to);
      matches = ours;
    }
    const time = now();
    const started = matchesOn(matches, time).filter((match) => match.status !== 'finished');
    if (started.length === 0) return matches;

    // The source doesn't change its mind about a match that is over, and the provider can take
    // hours to confirm it, so don't spend the source's daily limit on asking again.
    ours ??= await saved?.(competitionCode, from, to);
    const over = new Set(
      ours?.filter((match) => match.ended === true).map((match) => match.externalId),
    );
    const open = started.filter((match) => !over.has(match.externalId));
    if (open.length === 0) return matches;

    const playing = new Map<string, LiveScore>();
    const ended = new Map<string, LiveScore>();
    try {
      findAll(started, await source.live(competitionCode), playing, matches);
      // A match the source has finished drops out of its live list. One that kicks off late is in
      // neither list, so don't ask about it every time.
      const missing = open.filter(
        (match) =>
          !playing.has(match.externalId) &&
          time.getTime() - match.kickoffAt.getTime() >= SOONEST_END_MS,
      );
      for (const day of new Set(missing.map((match) => dayOf(match.kickoffAt)))) {
        findAll(missing, await source.finished(competitionCode, day), ended, matches);
      }
    } catch (error) {
      onError?.(error);
    }

    const asked = new Set(open.map((match) => match.externalId));
    return matches.map((match) => {
      const live = playing.get(match.externalId);
      if (live !== undefined) {
        return {
          ...match,
          status: 'live',
          ended: false,
          ...(live.score !== null && { score: live.score, clock: null }),
        };
      }
      const final = ended.get(match.externalId)?.score;
      if (final) return { ...match, status: 'live', ended: true, score: final, clock: null };
      return asked.has(match.externalId) && match.status === 'live'
        ? { ...match, behind: true }
        : match;
    });
  },
});

const dayOf = (at: Date) => at.toISOString().slice(0, 10);

/** Adds to `found` each of `matches` that one of the source's is. `ours` is every match we have. */
const findAll = (
  matches: readonly ProviderMatch[],
  scores: readonly LiveScore[],
  found: Map<string, LiveScore>,
  ours: readonly ProviderMatch[],
) => {
  for (const match of matches) {
    if (found.has(match.externalId)) continue;
    const live = sameMatch(match, scores, ours);
    if (live !== undefined) found.set(match.externalId, live);
  }
};

/**
 * The source's match that is ours: the same kickoff time and the same home or away team by name.
 * One team is enough, since it plays one match at a time, so a team the two name differently
 * ("Spurs") still gets its score. When only one match of each kicks off at that time, the time
 * alone is enough.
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
      sameTeam(match.homeTeamName, score.homeTeamName) ||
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

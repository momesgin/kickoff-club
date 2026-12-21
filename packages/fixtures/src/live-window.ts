import type { ProviderMatch } from './provider.ts';

const HOUR = 3_600_000;

/**
 * How long after kickoff a match is polled whatever its status: about 2 hours of football, plus
 * time for a delayed or corrected final score to come through.
 */
export const SETTLE_HOURS = 3;

/** How long a match that never reported full time is still polled. */
export const STUCK_HOURS = 12;

/** The days to ask the provider about (`YYYY-MM-DD`, both included): wide enough for stuck matches. */
export const pollDays = (now: Date): { readonly from: string; readonly to: string } => ({
  from: day(new Date(now.getTime() - STUCK_HOURS * HOUR)),
  to: day(now),
});

/**
 * The matches that are on right now, by the provider's own data, so deciding needs no database.
 * Also used on our own saved matches, to know how long a page keeps reloading (#535).
 *
 * A match is on from its kickoff until {@link SETTLE_HOURS} later. One still not finished after
 * that (a late kickoff, or a provider slow to say full time) stays on for up to
 * {@link STUCK_HOURS}. Postponed and cancelled matches are never on.
 */
export const matchesOn = <M extends Pick<ProviderMatch, 'kickoffAt' | 'status'>>(
  matches: readonly M[],
  now: Date,
): readonly M[] => {
  const time = now.getTime();
  return matches.filter((match) => {
    if (match.status === 'postponed' || match.status === 'cancelled') return false;
    const sinceKickoff = time - match.kickoffAt.getTime();
    if (sinceKickoff < 0 || sinceKickoff > STUCK_HOURS * HOUR) return false;
    return sinceKickoff <= SETTLE_HOURS * HOUR || match.status !== 'finished';
  });
};

const day = (at: Date) => at.toISOString().slice(0, 10);

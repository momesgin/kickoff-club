import type { Side } from '@kickoff/core';
import type { CorrectionKind, ResultCorrection } from '@kickoff/db';

/** The longest reason an admin can give, as the database allows. */
export const maxReasonLength = 200;

/** The highest score the form takes for one side. */
export const maxCorrectionScore = 30;

export interface CorrectionInput {
  readonly kind: CorrectionKind;
  readonly homeScore: number | null;
  readonly awayScore: number | null;
  readonly reason: string;
}

export type ParsedCorrection =
  | { readonly ok: true; readonly value: CorrectionInput }
  | { readonly ok: false; readonly error: string };

const kinds: readonly CorrectionKind[] = ['score', 'postponed', 'void'];

const scoreOf = (value: FormDataEntryValue | null): number | null => {
  if (typeof value !== 'string' || !/^\d{1,2}$/.test(value)) return null;
  const n = Number(value);
  return n <= maxCorrectionScore ? n : null;
};

/** Reads the correct-result form: `kind`, `home`, `away` and `reason`. */
export const parseCorrection = (form: FormData): ParsedCorrection => {
  const kind = form.get('kind');
  if (typeof kind !== 'string' || !kinds.includes(kind as CorrectionKind)) {
    return { ok: false, error: 'Choose what to correct.' };
  }
  const rawReason = form.get('reason');
  const reason = (typeof rawReason === 'string' ? rawReason : '').trim().replace(/\s+/g, ' ');
  if (reason === '') return { ok: false, error: 'Add a reason. It shows in the activity log.' };
  if (reason.length > maxReasonLength) {
    return {
      ok: false,
      error: `Keep the reason to ${String(maxReasonLength)} characters or fewer.`,
    };
  }
  if (kind !== 'score') {
    return {
      ok: true,
      value: { kind: kind as CorrectionKind, homeScore: null, awayScore: null, reason },
    };
  }
  const homeScore = scoreOf(form.get('home'));
  const awayScore = scoreOf(form.get('away'));
  if (homeScore === null || awayScore === null) {
    return { ok: false, error: 'Enter both scores.' };
  }
  return { ok: true, value: { kind: 'score', homeScore, awayScore, reason } };
};

const outcomeOf = (home: number, away: number): Side =>
  home > away ? 'home' : home < away ? 'away' : 'draw';

/** "2–1", with an en dash as everywhere in the app. */
export const scoreLine = (home: number, away: number) => `${String(home)}–${String(away)}`;

/**
 * A round's matches as the pool sees them, once the pool's corrections (#44) are applied. A
 * corrected score makes the match finished with that score; postponed and void take the score off.
 */
export const correctRoundMatches = <
  T extends {
    id: string;
    status: string;
    result: { homeScore: number; awayScore: number; outcome: Side } | null;
  },
>(
  matches: readonly T[],
  corrections: readonly Pick<ResultCorrection, 'matchId' | 'kind' | 'homeScore' | 'awayScore'>[],
): T[] => {
  const byMatch = new Map(corrections.map((correction) => [correction.matchId, correction]));
  return matches.map((match) => {
    const correction = byMatch.get(match.id);
    if (!correction) return match;
    if (correction.kind === 'postponed') return { ...match, status: 'postponed', result: null };
    if (correction.kind === 'void') return { ...match, status: 'cancelled', result: null };
    if (correction.homeScore === null || correction.awayScore === null) return match;
    return {
      ...match,
      status: 'finished',
      result: {
        homeScore: correction.homeScore,
        awayScore: correction.awayScore,
        outcome: outcomeOf(correction.homeScore, correction.awayScore),
      },
    };
  });
};

/** "Brentford win" or "draw", for the line under the scores. */
export const outcomeWords = (home: number, away: number, homeName: string, awayName: string) => {
  const outcome = outcomeOf(home, away);
  return outcome === 'draw' ? 'draw' : `${outcome === 'home' ? homeName : awayName} win`;
};

/** What a corrected row says under the match: "Feed said 1–1 · Mo". */
export const correctionNote = (
  correction: Pick<ResultCorrection, 'feedScore' | 'correctedByName'>,
): string => {
  const feed =
    correction.feedScore === null ? 'Feed had no score' : `Feed said ${correction.feedScore}`;
  return correction.correctedByName === null ? feed : `${feed} · ${correction.correctedByName}`;
};

/** The words for a match's state in the admin's results list. */
export const statusLabel = (status: string): string => {
  switch (status) {
    case 'finished':
      return 'FT';
    case 'live':
      return 'Live';
    case 'postponed':
      return 'Postponed';
    case 'cancelled':
      return 'Void';
    default:
      return 'Not started';
  }
};

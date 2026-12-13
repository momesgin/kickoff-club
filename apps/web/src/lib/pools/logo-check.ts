import { matchLogoNames } from '@kickoff/core';

import type { MatchableTeam } from '@kickoff/core';

/** One uploaded file on the check screen (#211), and the team it's going to. */
export interface CheckRow {
  readonly key: string;
  readonly name: string;
  /** The team it will be saved for; empty when the admin hasn't picked one (it's left out). */
  readonly teamId: string;
  /** What the matching made of the file name, for the badge. */
  readonly status: 'matched' | 'check' | 'none';
  /** The teams the name could mean, best first, offered at the top of the list. */
  readonly candidates: readonly string[];
}

/**
 * The check screen's rows for some uploaded files, matched by name. Only clear matches start
 * with a team; the admin picks the rest. Clear matches come last, so what needs a look is first.
 * It takes names only, so one image of every team's logo cut into pieces (#212) can use it too.
 */
export const checkRows = (
  files: readonly { readonly key: string; readonly name: string }[],
  teams: readonly MatchableTeam[],
): CheckRow[] => {
  const matches = matchLogoNames(
    files.map((file) => file.name),
    [...teams],
  );
  const rows = files.map((file, index): CheckRow => {
    const match = matches[index] ?? { status: 'none' };
    return match.status === 'matched'
      ? { ...file, teamId: match.teamId, status: 'matched', candidates: [match.teamId] }
      : {
          ...file,
          teamId: '',
          status: match.status,
          candidates: match.status === 'check' ? match.candidates : [],
        };
  });
  const order = { check: 0, none: 1, matched: 2 } as const;
  return rows.sort((a, b) => order[a.status] - order[b.status]);
};

/** Gives a file to a team. Another file that had the team loses it, so each team gets one. */
export const pickTeam = (rows: readonly CheckRow[], key: string, teamId: string): CheckRow[] =>
  rows.map((row) => {
    if (row.key === key) return { ...row, teamId };
    return teamId !== '' && row.teamId === teamId ? { ...row, teamId: '' } : row;
  });

/** "20 files · 18 matched · 2 to check", or "20 logos · …" for logos cut from one image. */
export const checkSummary = (rows: readonly CheckRow[], unit: 'file' | 'logo' = 'file'): string => {
  const ready = rows.filter((row) => row.teamId !== '').length;
  const files = rows.length === 1 ? `1 ${unit}` : `${String(rows.length)} ${unit}s`;
  const open = rows.length - ready;
  return open === 0
    ? `${files} · all matched`
    : `${files} · ${String(ready)} matched · ${String(open)} to check`;
};

/** "Save 18 images". */
export const saveLabel = (rows: readonly CheckRow[]): string => {
  const ready = rows.filter((row) => row.teamId !== '').length;
  return ready === 1 ? 'Save 1 image' : `Save ${String(ready)} images`;
};

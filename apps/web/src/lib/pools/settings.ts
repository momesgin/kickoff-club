import { EXACT_SCORE_POINTS, RIGHT_RESULT_POINTS } from '@kickoff/core';

import { createPoolSchema } from './create.ts';

import type { PoolSettings } from '@kickoff/db';

/** The same checks as on Create a pool. */
export const poolNameSchema = createPoolSchema.shape.name;
export const prizeNoteSchema = createPoolSchema.shape.prizeNote;
export const MAX_POOL_NAME = 40;
export const MAX_PRIZE_NOTE = 120;

export interface SettingsLine {
  readonly label: string;
  readonly hint: string;
}

export interface SettingsView {
  readonly competition: string;
  readonly rules: readonly SettingsLine[];
  /** "Rules locked when Matchweek 1 kicked off." Null when the season has no rounds yet. */
  readonly lockNote: string | null;
}

const points = (count: number) => `${String(count)} ${count === 1 ? 'point' : 'points'}`;

/**
 * Manage › Settings (Penpot `phone / manage-settings`): the pool's competition and its rules in
 * plain words, and when the rules lock. Rules can't change once the first counting round locks.
 */
export const settingsView = (settings: PoolSettings): SettingsView => {
  const label = settings.roundLabel;
  const word = label.toLocaleLowerCase('en-GB');
  let lockNote: string | null = null;
  if (settings.firstRound !== null) {
    const round = `${label} ${String(settings.firstRound)}`;
    lockNote = settings.rulesLocked
      ? `Rules locked when ${round} kicked off, so the table stays fair.`
      : `Rules lock when ${round} kicks off.`;
  }

  return {
    competition: `${settings.competitionName} ${settings.seasonName}`,
    rules: [
      {
        label: 'Picks',
        hint:
          settings.pickStyle === 'score'
            ? 'The score of each match'
            : 'Home or Away · a draw counts for away',
      },
      {
        label: 'Points',
        hint:
          settings.pickStyle === 'score'
            ? `${points(EXACT_SCORE_POINTS)} for the exact score · ${points(RIGHT_RESULT_POINTS)} for the right result`
            : `${points(settings.pointsPerCorrectPick)} per correct pick · ${points(settings.missedPickPoints)} for a missed pick`,
      },
      { label: 'Deadline', hint: `First kickoff of each ${word}` },
      { label: 'Postponed matches', hint: 'Count when played · picks stay locked' },
      {
        label: 'Season start',
        hint:
          settings.startsFrom === null
            ? 'Whole season'
            : `From ${label} ${String(settings.startsFrom)}`,
      },
    ],
    lockNote,
  };
};
